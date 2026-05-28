#!/bin/bash
set -e

echo "==> Starting Docker..."
open -a Docker
sleep 8

echo "==> Starting MongoDB..."
if docker ps -a --format '{{.Names}}' | grep -q '^hotel_mongo$'; then
  docker start hotel_mongo
else
  docker run -d --name hotel_mongo -p 27017:27017 mongo:7.0
  sleep 4
  echo "==> Restoring DB dump..."
  docker cp ./db_dump hotel_mongo:/dump
  docker exec hotel_mongo mongorestore --db=hotel_task --drop /dump/hotel_task
fi
sleep 2

echo "==> Starting backend on :5000..."
cd backend
npm run dev &
BACKEND_PID=$!
sleep 4

echo "==> Starting frontend on :5173..."
cd ../frontend
npm run dev &

echo ""
echo "✅ All services started."
echo "   Backend:  http://localhost:5000"
echo "   Frontend: http://localhost:5173"
echo ""
echo "Press Ctrl+C to stop all."
wait $BACKEND_PID
