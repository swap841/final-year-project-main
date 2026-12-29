/**
 * FILE: supabase/migrations/010_mentorship_fix.sql
 * PURPOSE: Idempotent repair for a DB that was built from an older schema where
 *          mentorship_*.alumni_id existed. On a fresh 001 this is a no-op.
 */
-- 1. Schema normalization (idempotent)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public'
                 AND table_name = 'mentorship_profiles' AND column_name = 'alumni_id') THEN
        ALTER TABLE public.mentorship_profiles RENAME COLUMN alumni_id TO mentor_id;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public'
                 AND table_name = 'mentorship_profiles' AND column_name = 'mentor_role') THEN
        ALTER TABLE public.mentorship_profiles ADD COLUMN mentor_role public.user_role NOT NULL DEFAULT 'ALUMNI';
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public'
                 AND table_name = 'mentorship_requests' AND column_name = 'alumni_id') THEN
        ALTER TABLE public.mentorship_requests RENAME COLUMN alumni_id TO mentor_id;
    END IF;
END $$;

-- 2. Drop the trigger FIRST, then dependent policies, then the functions.
DROP TRIGGER IF EXISTS mentorship_guard ON public.mentorship_requests;

DROP POLICY IF EXISTS mp_select ON public.mentorship_profiles;
DROP POLICY IF EXISTS mp_write  ON public.mentorship_profiles;
DROP POLICY IF EXISTS mr_select ON public.mentorship_requests;
DROP POLICY IF EXISTS mr_insert ON public.mentorship_requests;
DROP POLICY IF EXISTS mr_update ON public.mentorship_requests;
DROP POLICY IF EXISTS mr_delete ON public.mentorship_requests;

DROP FUNCTION IF EXISTS public.is_available_mentor(uuid);
DROP FUNCTION IF EXISTS public.has_mentorship(uuid);
DROP FUNCTION IF EXISTS public.mentorship_guard();

-- 3. Recreate functions against mentor_id
CREATE FUNCTION public.is_available_mentor(mid uuid) RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET SEARCH_PATH = PUBLIC AS $$
    SELECT EXISTS (
        SELECT 1 FROM mentorship_profiles mp
        WHERE mp.mentor_id = mid
          AND mp.available
          AND (SELECT COUNT(*) FROM mentorship_requests r
               WHERE r.mentor_id = mid AND r.status = 'ACCEPTED') < mp.max_mentees
    );
$$;

CREATE FUNCTION public.has_mentorship(other UUID) RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET SEARCH_PATH = PUBLIC AS $$
    SELECT EXISTS (
        SELECT 1 FROM mentorship_requests
        WHERE status = 'ACCEPTED'
          AND ((student_id = auth.uid() AND mentor_id = other)
               OR (mentor_id = auth.uid() AND student_id = other))
    );
$$;

CREATE FUNCTION public.mentorship_guard() RETURNS TRIGGER
LANGUAGE PLPGSQL SECURITY DEFINER SET SEARCH_PATH = PUBLIC AS $$
BEGIN
    IF NEW.student_id <> OLD.student_id
       OR NEW.mentor_id <> OLD.mentor_id
       OR NEW.message IS DISTINCT FROM OLD.message THEN
        RAISE EXCEPTION 'mentorship request fields are immutable';
    END IF;
    IF NEW.status = 'ACCEPTED' AND OLD.status <> 'ACCEPTED' AND (
        SELECT COUNT(*) FROM mentorship_requests
        WHERE mentor_id = NEW.mentor_id AND status = 'ACCEPTED'
    ) >= COALESCE((SELECT max_mentees FROM mentorship_profiles WHERE mentor_id = NEW.mentor_id), 0) THEN
        RAISE EXCEPTION 'mentee limit reached';
    END IF;
    RETURN NEW;
END $$;

-- 4. Recreate policies + trigger
CREATE POLICY mp_select ON public.mentorship_profiles FOR SELECT USING (
    mentor_id = auth.uid()
    OR (public.is_verified() AND public.shares_college(mentor_id))
);

CREATE POLICY mp_write ON public.mentorship_profiles FOR ALL
USING (mentor_id = auth.uid())
WITH CHECK (
    mentor_id = auth.uid()
    AND (
        public.has_role_in_college('ALUMNI', (SELECT college_id FROM user_roles WHERE user_id = mentor_id AND is_active LIMIT 1))
        OR public.has_role('FACULTY')
        OR public.has_role('TPO')
        OR public.has_role('COLLEGE_ADMIN')
    )
);

CREATE POLICY mr_select ON public.mentorship_requests FOR SELECT USING (
    auth.uid() IN (student_id, mentor_id)
);

CREATE POLICY mr_insert ON public.mentorship_requests FOR INSERT WITH CHECK (
    student_id = auth.uid()
    AND mentor_id <> auth.uid()
    AND status = 'PENDING'
    AND public.is_verified()
    AND public.has_role('STUDENT')
    AND public.is_available_mentor(mentor_id)
);

CREATE POLICY mr_update ON public.mentorship_requests FOR UPDATE
USING (mentor_id = auth.uid() AND status = 'PENDING')
WITH CHECK (mentor_id = auth.uid() AND status IN ('ACCEPTED','DECLINED'));

CREATE POLICY mr_delete ON public.mentorship_requests FOR DELETE USING (
    student_id = auth.uid() AND status = 'PENDING'
);

CREATE TRIGGER mentorship_guard
BEFORE UPDATE ON public.mentorship_requests
FOR EACH ROW EXECUTE FUNCTION public.mentorship_guard();

-- 5. Mentor matches (returns mentor_id, not alumni_id)
DROP FUNCTION IF EXISTS public.mentor_matches(int, int);

CREATE FUNCTION public.mentor_matches(lim INT DEFAULT 20, off INT DEFAULT 0)
RETURNS TABLE (
    mentor_id UUID,
    score INT,
    matched TEXT[],
    same_department BOOLEAN,
    mentor_role PUBLIC.USER_ROLE
)
LANGUAGE SQL STABLE SECURITY DEFINER SET SEARCH_PATH = PUBLIC AS $$
    WITH me AS (
        SELECT s.department_id, s.goals, d.name AS dept, i.parent_institution_id AS university_id
        FROM students s
        LEFT JOIN departments d ON d.id = s.department_id
        LEFT JOIN institutions i ON i.id = s.college_id
        WHERE s.user_id = AUTH.UID() LIMIT 1
    ), terms AS (
        SELECT DISTINCT LOWER(TRIM(t)) AS t
        FROM me, UNNEST(me.goals || ARRAY[me.dept]) AS t
        WHERE t IS NOT NULL AND CHAR_LENGTH(TRIM(t)) >= 3
    ), m AS (
        SELECT mp.mentor_id, mp.mentor_role, mp.created_at,
            COALESCE(ARRAY(
                SELECT a FROM UNNEST(mp.areas) AS a
                WHERE EXISTS (SELECT 1 FROM terms
                             WHERE LOWER(a) LIKE '%' || terms.t || '%'
                                OR terms.t LIKE '%' || LOWER(a) || '%')
            ), '{}') AS matched,
            COALESCE((
                SELECT al.department_id = me.department_id
                FROM alumni al, me
                WHERE al.user_id = mp.mentor_id
            ), FALSE) AS same_dept
        FROM mentorship_profiles mp
        JOIN user_roles ur ON ur.user_id = mp.mentor_id
            AND ur.is_active
            AND ur.role IN ('FACULTY','TPO','COLLEGE_ADMIN','ALUMNI')
        LEFT JOIN alumni al ON al.user_id = mp.mentor_id
        JOIN institutions i ON i.id = ur.college_id
        CROSS JOIN me
        WHERE mp.available
          AND mp.mentor_id <> AUTH.UID()
          AND i.parent_institution_id = me.university_id
    )
    SELECT m.mentor_id,
           (CARDINALITY(m.matched) + CASE WHEN m.same_dept THEN 2 ELSE 0 END)::INT,
           m.matched,
           m.same_dept,
           m.mentor_role
    FROM m
    ORDER BY 2 DESC, m.created_at DESC
    LIMIT lim OFFSET off;
$$;

GRANT EXECUTE ON FUNCTION public.mentor_matches(int, int) TO AUTHENTICATED;

-- 6. Directory search (staff included, department shown)
DROP FUNCTION IF EXISTS public.directory_search(text, uuid, int, int);

CREATE FUNCTION public.directory_search(q TEXT DEFAULT NULL, college UUID DEFAULT NULL, lim INT DEFAULT 20, off INT DEFAULT 0)
RETURNS TABLE (
    id UUID, name TEXT, headline TEXT, photo_url TEXT,
    role PUBLIC.USER_ROLE, college_id UUID, college_name TEXT,
    batch_year INT, company TEXT, department TEXT
)
LANGUAGE SQL STABLE SECURITY DEFINER SET SEARCH_PATH = PUBLIC AS $$
    SELECT DISTINCT ON (u.id) u.id, u.name, u.headline, u.photo_url,
           ur.role, ur.college_id, i.name,
           CASE WHEN ur.role = 'ALUMNI' THEN a.batch_year ELSE NULL END AS batch_year,
           CASE WHEN AUTH.UID() IS NOT NULL
                AND COALESCE((SELECT visibility FROM privacy_settings ps
                             WHERE ps.user_id = u.id AND ps.field = 'company'),
                             'VERIFIED_USERS') <> 'ONLY_ME'
                THEN a.company ELSE NULL END AS company,
           CASE WHEN ur.role IN ('FACULTY','TPO') THEN d.name ELSE NULL END AS department
    FROM users u
    JOIN user_roles ur ON ur.user_id = u.id
        AND ur.is_active
        AND ur.role IN ('STUDENT','ALUMNI','FACULTY','COLLEGE_ADMIN','TPO')
    JOIN institutions i ON i.id = ur.college_id
    LEFT JOIN alumni a ON a.user_id = u.id
    LEFT JOIN departments d ON d.id = ur.department_id
    WHERE (ur.role IN ('STUDENT','ALUMNI')
           AND EXISTS (SELECT 1 FROM verification_requests v
                      WHERE v.user_id = u.id AND v.status = 'APPROVED'))
       OR ur.role IN ('FACULTY','COLLEGE_ADMIN','TPO')
      AND (college IS NULL OR ur.college_id = college)
      AND (q IS NULL OR q = ''
           OR u.name ILIKE '%' || q || '%'
           OR u.headline ILIKE '%' || q || '%'
           OR a.company ILIKE '%' || q || '%'
           OR d.name ILIKE '%' || q || '%')
    ORDER BY u.id
    LIMIT LEAST(GREATEST(lim, 1), 50) OFFSET GREATEST(off, 0);
$$;

GRANT EXECUTE ON FUNCTION public.directory_search(text, uuid, int, int) TO ANON, AUTHENTICATED;