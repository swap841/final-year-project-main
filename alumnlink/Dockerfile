# FILE: Dockerfile
# PURPOSE: Run AlumnLink as one small container. OPTIONAL — the app runs on Vercel with no Docker at all.
#          Nothing here is AWS-specific: it just packages `next build` (output: 'standalone') so the same
#          app can run on any machine that has Node or Docker.
# USAGE:   docker build -t alumnlink \
#            --build-arg NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co \
#            --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key> .
#          docker run -p 3000:3000 --env-file .env.production alumnlink
# NOTE:    NEXT_PUBLIC_* values are baked into the browser bundle at BUILD time (that is why they are
#          build args). Everything else (service role key, Razorpay, SMTP, FCM) is read at RUN time from
#          the environment — never bake a secret into an image.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
# .next/standalone holds server.js plus only the node_modules the app actually imports.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
