FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/landing-page-angular/browser /usr/share/nginx/html
RUN rm -f /usr/share/nginx/html/config.json

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
