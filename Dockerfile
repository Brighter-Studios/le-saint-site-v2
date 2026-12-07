FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Paused unless the build says live (src/advent/stage.ts). Set by docker-compose from ADVENT_STAGE.
ARG VITE_ADVENT_STAGE=paused
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/day3-gate.conf /etc/nginx/conf.d/day3-gate.conf
COPY deploy/carte-gate.conf /etc/nginx/conf.d/carte-gate.conf
COPY deploy/day5-gate.conf /etc/nginx/conf.d/day5-gate.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
