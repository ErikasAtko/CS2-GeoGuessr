# The whole game in one image: the API serves the built frontend, the location images and the live hub from one
# address, so the browser needs no CORS. Built by deploy/compose.yaml; deploy/README.md has the steps.

# 1. The frontend. VITE_API_URL is the address players open; Vite builds it into the page.
FROM node:lts-alpine AS frontend
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ARG VITE_API_URL
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

# 2. The API. The project file alone first, so a change to the code doesn't download every package again.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS backend
WORKDIR /src
COPY CS2-GEO/CS2-GEO.csproj CS2-GEO/
RUN dotnet restore CS2-GEO/CS2-GEO.csproj
COPY CS2-GEO/ CS2-GEO/
RUN dotnet publish CS2-GEO/CS2-GEO.csproj --configuration Release --no-restore --output /app

# 3. What runs: the published API, with the built frontend in its wwwroot next to the location images.
FROM mcr.microsoft.com/dotnet/aspnet:10.0
# deploy.sh removes this image's old versions by this label, and nothing else.
LABEL app=cs2guessr
WORKDIR /app
COPY --from=backend /app ./
COPY --from=frontend /src/frontend/dist ./wwwroot/
# The base image's unprivileged user. ASP.NET listens on port 8080 (ASPNETCORE_HTTP_PORTS in the base image).
USER $APP_UID
ENTRYPOINT ["dotnet", "CS2_GEO.dll"]
