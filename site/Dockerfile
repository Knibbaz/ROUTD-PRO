FROM node:24-alpine AS build
WORKDIR /site
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG PUBLIC_DEMO_URL
ARG PUBLIC_APP_URL
ARG PUBLIC_CONTACT_EMAIL
ARG PUBLIC_CONTACT_NAME
RUN npm run build

FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /site/dist /usr/share/nginx/html
