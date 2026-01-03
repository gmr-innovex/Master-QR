# Airline Boarding System

A full-stack application for managing group boarding passes with QR code scanning functionality.

## Prerequisites

- **Python 3.8+** (for backend)
- **Node.js 16+** and **npm** (for frontend)
- **MongoDB** (running on localhost:27017)

## Installation Steps

### 1. Install Backend Dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 2. Install Frontend Dependencies

```bash
cd frontend
npm install
```

## Running the Application

### Step 1: Start MongoDB

Make sure MongoDB is running on your system:

**Windows:**
```bash
# If MongoDB is installed as a service, it should start automatically
# Or start it manually:
mongod
```

**Linux/Mac:**
```bash
# Start MongoDB service
sudo systemctl start mongod
# Or
mongod
```

### Step 2: Start Backend Server

Open a terminal/command prompt and run:

**Windows (PowerShell):**
```powershell
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

**Or use the batch file:**
```powershell
cd backend
.\start_server.bat
```

**Linux/Mac:**
```bash
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

**Or use the shell script:**
```bash
cd backend
chmod +x start_server.sh
./start_server.sh
```

The backend will be available at:
- API: `http://localhost:8000`
- API Documentation: `http://localhost:8000/docs`

### Step 3: Start Frontend Server

Open a **new** terminal/command prompt and run:

```bash
cd frontend
npm run dev
```

The frontend will be available at:
- Local: `http://localhost:5175`
- Network: `http://YOUR_IP_ADDRESS:5175` (for mobile devices)

## Usage

1. **Access the Application:**
   - Open your browser and go to `http://localhost:5175`

2. **Create a Group:**
   - Click "Group Login"
   - A QR code will be generated automatically
   - Share the QR code with passengers

3. **Join Group (Mobile):**
   - Scan the QR code with a mobile device on the same Wi-Fi network
   - Enter passport number and PNR
   - Click "Join"

4. **View Details:**
   - Click "Finish & View Details" to see all participants
   - Print individual boarding passes for each passenger

5. **Individual Check-in:**
   - Click "Individual Login"
   - Click "Start Scanning"
   - Enter passport details if needed
   - View and print boarding pass

## API Endpoints

- `POST /group/create` - Create a new group
- `GET /group/all` - Get all groups
- `POST /passenger/add` - Add a passenger to a group
- `GET /passenger/group/{group_id}` - Get passengers by group ID
- `PUT /passenger/finish/{passport_no}` - Mark passenger as finished

## Troubleshooting

### Backend won't start
- Make sure MongoDB is running: `mongod` or check MongoDB service
- Check if port 8000 is available: `netstat -ano | findstr :8000` (Windows) or `lsof -i :8000` (Linux/Mac)
- Install dependencies: `pip install -r requirements.txt`

### Frontend won't start
- Check if port 5175 is available
- Install dependencies: `npm install`
- Clear node_modules and reinstall: `rm -rf node_modules && npm install`

### Mobile device can't connect
- Make sure both devices are on the same Wi-Fi network
- Check firewall settings (allow port 8000 and 5175)
- Verify backend is running with `--host 0.0.0.0` flag
- Check your network IP address: `ipconfig` (Windows) or `ifconfig` (Linux/Mac)

### QR code not working
- Ensure frontend is accessible from network IP (not just localhost)
- Check that the backend is running with `--host 0.0.0.0`
- Verify mobile device can access `http://YOUR_IP:5175`

## Project Structure

```
airline-boarding-system/
├── backend/
│   ├── main.py              # FastAPI backend server
│   ├── requirements.txt     # Python dependencies
│   ├── start_server.bat     # Windows startup script
│   └── start_server.sh      # Linux/Mac startup script
├── frontend/
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── config/          # API configuration
│   │   └── App.jsx          # Main app component
│   ├── package.json         # Node.js dependencies
│   └── vite.config.js       # Vite configuration
└── README.md                # This file
```

## Features

- ✅ Group boarding with QR code generation
- ✅ Mobile-friendly join page
- ✅ Real-time participant tracking
- ✅ Individual boarding pass printing
- ✅ System date/time integration
- ✅ Network-accessible for mobile devices

## Notes

- The backend must be started with `--host 0.0.0.0` to allow network access
- MongoDB must be running before starting the backend
- Both servers support hot-reload (auto-refresh on code changes)

