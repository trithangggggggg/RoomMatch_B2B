# syntax=docker/dockerfile:1
# =============================================================================
#  Dockerfile Frontend - Multi-stage build (React 19 + Vite 8 + Nginx)
# =============================================================================

# ---------- Stage 1: build - biên dịch static files bằng Node.js 24 ----------
FROM node:24-alpine AS build
WORKDIR /app

ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---------- Stage 2: runtime - Nginx phục vụ static files ----------
FROM nginx:1.27-alpine AS runtime

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
