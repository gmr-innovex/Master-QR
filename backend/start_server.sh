#!/bin/bash
echo "Starting Backend Server..."
echo "Make sure MongoDB is running before starting the server!"
echo ""
uvicorn main:app --reload --host 0.0.0.0 --port 8000

