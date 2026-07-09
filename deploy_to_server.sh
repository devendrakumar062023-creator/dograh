#!/bin/bash

# Configuration
SERVER_IP="187.127.191.211"
SERVER_USER="root"
SERVER_PASSWORD="Binda99@2211"
REMOTE_DIR="/opt/techfree" # Destination directory on the server

echo "🚀 Starting deployment to $SERVER_IP..."

# Check if sshpass is installed
if ! command -v sshpass &> /dev/null; then
    echo "❌ sshpass is not installed."
    echo "Please install it first:"
    echo "  Ubuntu/Debian: sudo apt-get install sshpass"
    echo "  macOS: brew install hudochenkov/sshpass/sshpass"
    exit 1
fi

# 1. Sync the codebase to the remote server using rsync
# We exclude node_modules, venv, and .git so the transfer is fast and clean
echo "📦 Syncing files to remote server..."
sshpass -p "$SERVER_PASSWORD" rsync -avz \
    -e "ssh -o StrictHostKeyChecking=no" \
    --exclude 'node_modules' \
    --exclude 'venv' \
    --exclude '.git' \
    --exclude '.next' \
    --exclude '__pycache__' \
    --exclude '.env' \
    ./ "$SERVER_USER@$SERVER_IP:$REMOTE_DIR"

if [ $? -ne 0 ]; then
    echo "❌ Failed to sync files."
    exit 1
fi

# 2. Build and restart Docker containers on the remote server
echo "🐳 Rebuilding and starting Docker containers..."
sshpass -p "$SERVER_PASSWORD" ssh -o StrictHostKeyChecking=no "$SERVER_USER@$SERVER_IP" << EOF
    cd $REMOTE_DIR
    echo "Setting up production environment variables..."
    cat << 'ENVEOF' > .env
TRAEFIK_HOST=srv1805337.hstgr.cloud
TURN_HOST=187.127.191.211
TURN_SECRET=Abf1BOlWGIUE4L502C6Dw4R4aKTHV61i
DB_PASSWORD=bc0621Nx2w7C8KNHrHpv5gbKlt3CLBGp
REDIS_PASSWORD=Zp4AQyYeUozUJ9zds0gOokimVnmQqKP0
MINIO_ACCESS_KEY=DHmpD7bLlQFjqCFrffCo
MINIO_SECRET_KEY=mcyqJhLNWuoov5bTLjNvsshN5QXIwspFEriS9pIK
OSS_JWT_SECRET=a4ul0aIXhrXb5UZXljxRACpPTPAwBBZq
COMPOSE_PROJECT_NAME=techfree
ENVEOF

    echo "Building and starting new containers for API and UI..."
    # Force remove any conflicting containers to prevent deployment failures
    docker rm -f techfree-api-1 techfree-ui-1 2>/dev/null || true
    
    # This will ONLY recreate api and ui, leaving your database, redis, and Traefik alone!
    docker compose -f docker-compose.prod.yaml up -d --build api ui
EOF

if [ $? -eq 0 ]; then
    echo "✅ Deployment successful!"
    echo "Your TechFree application should now be live."
else
    echo "❌ Deployment failed during Docker build/start."
fi
