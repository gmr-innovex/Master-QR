import React, { useState, useEffect } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Users, User, Check, ArrowLeft, Printer } from "lucide-react";
import { API_ENDPOINTS, apiCall, getQRCodeUrl } from "../config/api";
import Barcode from "react-barcode";

export default function GroupBoardingSystem() {
  const [screen, setScreen] = useState("home");
  const [masterQRCode, setMasterQRCode] = useState("");
  const [participants, setParticipants] = useState([]);
  const [formData, setFormData] = useState({ passport: "", pnr: "" });

  const [scanning, setScanning] = useState(false);
  const [scannedPassenger, setScannedPassenger] = useState(null);
  const [scannedCode, setScannedCode] = useState("");
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [scannedData, setScannedData] = useState(null);
  const [passportImage, setPassportImage] = useState(null);
  const videoRef = React.useRef(null);
  const canvasRef = React.useRef(null);
  const [cameraOn, setCameraOn] = useState(false);

  const TIME_ZONE = 'Asia/Kolkata';
  const scanPassportOCR = async () => {
  const formData = new FormData();
  formData.append("file", passportImage);

  const res = await fetch("http://127.0.0.1:8000/passport/scan", {
    method: "POST",
    body: formData
  });

  const data = await res.json();

  setFormData({
    passport: data.passport_no,
    pnr: ""
  });

  alert("Passport scanned successfully");
};
const capturePassport = async () => {
  const video = videoRef.current;
  const canvas = canvasRef.current;
  const ctx = canvas.getContext("2d");

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  ctx.drawImage(video, 0, 0);

  const stream = video.srcObject;
  stream.getTracks().forEach(track => track.stop());

  setCameraOn(false);
  setScanning(false);

  canvas.toBlob(async (blob) => {
    const formData = new FormData();
    formData.append("file", blob, "passport.jpg");

    const res = await fetch("http://127.0.0.1:8000/passport/scan", {
      method: "POST",
      body: formData
    });

    const data = await res.json();

    setFormData({
      passport: data.passport_no,
      pnr: ""
    });

    alert("Passport scanned successfully");
  });
};

  const formatISTDateTime = (date) => {
    return date
      ? new Intl.DateTimeFormat('en-US', {
          weekday: 'short',
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
          timeZone: TIME_ZONE,
        }).format(date)
      : '';
  };

  // Helper function to format time (IST)
  const formatTime = (date) => {
    return date.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true,
      timeZone: TIME_ZONE,
    });
  };

  // Helper function to format date (IST)
  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: TIME_ZONE,
    });
  };

  // Poll for participants when master QR is displayed
  useEffect(() => {
    if (screen === "master-qr" && masterQRCode) {
      fetchParticipants();
      const interval = setInterval(() => {
        fetchParticipants();
      }, 3000); // Poll every 3 seconds

      return () => clearInterval(interval);
    }
  }, [screen, masterQRCode]);

  const startPassportScan = async () => {
  setScanning(true);
  setCameraOn(true);

  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "environment" }
  });

  if (videoRef.current) {
    videoRef.current.srcObject = stream;
    videoRef.current.play();
  }
};

  // Generate QR once
  const generateQRCode = async () => {
    try {
      // create group on backend so it exists for joins
      const data = await apiCall(API_ENDPOINTS.CREATE_GROUP, {
        method: "POST",
        body: JSON.stringify({ flight_no: "AI 101" }),
      });
      const gid = data.group_id || data.groupId;
      setMasterQRCode(gid);
      setScreen("master-qr");
      // Start polling for participants
      fetchParticipants(gid);
    } catch (err) {
      console.error(err);
      alert(`Could not create group on server: ${err.message}`);
    }
  };

  const fetchParticipants = async (gid = masterQRCode) => {
    if (!gid) return;
    try {
      const data = await apiCall(API_ENDPOINTS.GET_PASSENGERS_BY_GROUP(gid));
      const mapped = data.map((p) => {
        // Parse the UTC datetime from backend and convert to local system time
        let joinedAt = "";
        if (p.created_at) {
          try {
            // Parse the datetime - handle both ISO string and datetime object
            const dateStr = typeof p.created_at === 'string' 
              ? p.created_at 
              : p.created_at.$date || p.created_at;
            
            // Create date object
            const dateObj = new Date(dateStr);
            
            // Format strictly to IST
            joinedAt = formatISTDateTime(dateObj);
          } catch (e) {
            console.error("Error parsing date:", e, p.created_at);
            joinedAt = "";
          }
        }
        
        return {
          id: p._id || p.passport_no || Date.now(),
          passport: p.passport_no || p.passport,
          pnr: p.pnr || p.pnr,
          name: p.name || p.passport_no,
          joinedAt: joinedAt,
          status: p.status || "in_progress",
        };
      });
      setParticipants(mapped);
    } catch (err) {
      console.error("fetchParticipants", err);
    }
  };

  const addPassengerToBackend = async (passenger) => {
    if (!masterQRCode) {
      alert("No active group. Create a group first.");
      return false;
    }
    try {
      await apiCall(API_ENDPOINTS.ADD_PASSENGER, {
        method: "POST",
        body: JSON.stringify({
          group_id: masterQRCode,
          passport_no: passenger.passport,
          pnr: passenger.pnr,
          name: passenger.name || passenger.passport,
        }),
      });
      await fetchParticipants();
      return true;
    } catch (err) {
      console.error("addPassengerToBackend", err);
      alert(`Failed to add passenger: ${err.message}`);
      return false;
    }
  };

  // Handle form submission from mobile scan
  const handleFormSubmit = async () => {
    if (formData.passport && formData.pnr) {
      if (!masterQRCode) {
        alert("No active group. Please create a group first.");
        return;
      }
      
      const success = await addPassengerToBackend({
        passport: formData.passport,
        pnr: formData.pnr,
        name: formData.passport,
      });
      
      if (success) {
        setFormData({ passport: "", pnr: "" });
        alert("Successfully joined the group!");
        setScreen("master-qr");
      }
    }
  };

  // Reset everything
  const resetSystem = () => {
    setScreen("home");
    setMasterQRCode("");
    setParticipants([]);
    setFormData({ passport: "", pnr: "" });
  };

  // Generate boarding pass data for a passenger
  const generateBoardingPassData = (passenger) => {
    const now = new Date();
    // Set boarding time to current time + 1 hour
    const boardingTime = new Date(now.getTime() + 60 * 60 * 1000);
    // Set departure time to current time + 1.5 hours
    const departureTime = new Date(now.getTime() + 90 * 60 * 1000);

    return {
      name: passenger.name || passenger.passport,
      passport: passenger.passport,
      pnr: passenger.pnr,
      nationality: "USA",
      flight: "AI 101",
      from: "LAX",
      to: "JFK",
      seat: `${Math.floor(Math.random() * 30) + 1}${String.fromCharCode(65 + Math.floor(Math.random() * 6))}`,
      gate: `A${Math.floor(Math.random() * 10) + 1}`,
      boarding: formatTime(boardingTime),
      departure: formatTime(departureTime),
      date: formatDate(now),
      dateTime: formatISTDateTime(now),
      qr: getQRCodeUrl(`/boarding/BP-${passenger.passport}`),
    };
  };

  // Print boarding pass for a specific passenger
  const printBoardingPass = (passenger) => {
    const boardingPassData = generateBoardingPassData(passenger);
    setScannedPassenger(boardingPassData);
    setScreen('individual-boarding-pass');
    // Trigger print after a short delay to ensure the screen is rendered
    setTimeout(() => {
      window.print();
    }, 500);
  };
const verifyPassenger = async () => {
  if (!scannedCode) return;

  const [passport_no, pnr] = scannedCode.split("|");

  setVerifying(true);
  setVerifyResult(null);

  try {
    const res = await apiCall(API_ENDPOINTS.VERIFY_PASSENGER, {
      method: "POST",
      body: JSON.stringify({ passport_no, pnr }),
    });

    setVerifyResult(res.valid ? "verified" : "invalid");
  } catch {
    setVerifyResult("error");
  } finally {
    setVerifying(false);
  }
};
const handleKeyDown = async (e) => {
  if (e.key === "Enter") {
    const res = await fetch("http://127.0.0.1:8000/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: scanValue })
    });

    const data = await res.json();
    setPassport(data.passport);
    setPnr(data.pnr);
    setStatus(data.status);
    setScanValue("");
  }
};

  const finishGrouping = async () => {
    if (participants.length === 0) {
      alert('No participants have joined yet!');
      return;
    }
    // Fetch latest details before showing the details screen
    await fetchParticipants();
    setScreen('details');
  };

  // Scanner handlers (replace existing scanner implementation)
  const handleScan = (data) => {
    if (data) {
      // Example QR content: "PNR90876|N4587123"
      const [pnr, passport] = data.split("|");
      setScannedData({ pnr, passport });
      // keep raw scanned code as well for backward compatibility
      setScannedCode(data);
    }
  };

  const handleError = (err) => {
    console.error(err);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Home Screen */}
        {screen === "home" && (
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center">
              <h1 className="text-4xl font-bold text-indigo-900 mb-12">
                Airline Boarding System
              </h1>
              <div className="grid md:grid-cols-2 gap-6">
                <button
                  onClick={generateQRCode}
                  className="bg-white p-8 rounded-2xl shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
                >
                  <Users className="w-16 h-16 mx-auto mb-4 text-indigo-600" />
                  <h2 className="text-2xl font-semibold text-gray-800 mb-2">
                    Group Login
                  </h2>
                  <p className="text-gray-600">
                    Create a master QR for group check-in
                  </p>
                </button>

                <button
                  onClick={() => setScreen('passport-scan')}
                  className="bg-white p-8 rounded-2xl shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
                >
                  <User className="w-16 h-16 mx-auto mb-4 text-indigo-600" />
                  <h2 className="text-2xl font-semibold text-gray-800 mb-2">
                    Individual Login
                  </h2>
                  <p className="text-gray-600">
                    Scan passport for quick check-in
                  </p>
                </button>
              </div>
            </div>
          </div>
        )}

        {screen === 'passport-scan' && (
          <div className="min-h-screen flex items-center justify-center">
            <div className="bg-white rounded-2xl shadow-xl p-8 max-w-2xl w-full">
              <button
                onClick={resetSystem}
                className="flex items-center text-indigo-600 hover:text-indigo-800 mb-6"
              >
                <ArrowLeft className="w-5 h-5 mr-2" />
                Back to Home
              </button>
              
              <h2 className="text-3xl font-bold text-gray-800 mb-8 text-center">
                Passport Scanner
              </h2>
              
              <div className="text-center">
                {!scanning ? (
                  <div>
                    <div className="bg-gradient-to-br from-indigo-50 to-blue-50 p-12 rounded-xl mb-6">
                      <div className="bg-white p-8 rounded-lg inline-block border-4 border-dashed border-indigo-300">
                        <svg className="w-32 h-32 mx-auto text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <p className="mt-4 text-gray-600 font-semibold">
                          Place passport on scanner
                        </p>
                        <input
  type="file"
  accept="image/*"
  className="mt-4 mx-auto block text-sm text-gray-600"
  onChange={(e) => setPassportImage(e.target.files[0])}
/>

<button
  onClick={scanPassportOCR}
  disabled={!passportImage}
  className="mt-4 bg-indigo-500 text-white px-6 py-2 rounded-lg disabled:opacity-50"
>
  Scan Passport (OCR)
</button>

                      </div>
                    </div>
                    
                    <button
                      onClick={startPassportScan}
                      className="bg-indigo-600 text-white px-12 py-4 rounded-xl font-semibold text-lg hover:bg-indigo-700 transition-colors shadow-lg"
                    >
                      Start Scanning
                      {cameraOn && (
  <div className="mt-6 text-center">
    <video
      ref={videoRef}
      className="mx-auto rounded-xl border-4 border-indigo-500"
      width="320"
      height="240"
      autoPlay
    />
    <canvas ref={canvasRef} className="hidden"></canvas>

    <button
      onClick={capturePassport}
      className="mt-4 bg-green-600 text-white px-8 py-3 rounded-xl font-bold"
    >
      Capture Passport
    </button>
  </div>
)}

                    </button>

                  </div>
                ) : (
                  <div>
                    <div className="bg-gradient-to-br from-indigo-50 to-blue-50 p-12 rounded-xl mb-6">
                      <div className="animate-pulse">
                        <svg className="w-32 h-32 mx-auto text-indigo-600 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <p className="mt-4 text-indigo-600 font-semibold text-xl">
                        Scanning passport...
                      </p>
                      <div className="mt-4 flex justify-center">
                        <div className="w-64 h-2 bg-gray-200 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-600 animate-pulse" style={{width: '70%'}}></div>
                        </div>
                      </div>
                    </div>
                    <p className="text-gray-500">Please wait while we verify your passport</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {screen === 'individual-boarding-pass' && scannedPassenger && (
          <div className="min-h-screen flex items-center justify-center p-4">
            <div className="max-w-4xl w-full">
              {/* Success Message - Only visible on screen, not printed */}
              <div className="bg-gradient-to-r from-green-600 to-emerald-600 text-white p-6 rounded-t-2xl text-center print:hidden">
                <div className="flex items-center justify-center mb-2">
                  <Check className="w-10 h-10 mr-3" />
                  <h2 className="text-2xl font-bold">Check-in Successful!</h2>
                </div>
                <p className="text-green-100">Your boarding pass is ready</p>
              </div>

              {/* Boarding Pass - IndiGo Style */}
              <div className="bg-white shadow-xl overflow-hidden print:shadow-none boarding-pass-print flying-light relative">
                {/* Header with Logo and Barcode */}
                <div className="bg-gradient-to-r from-indigo-700 to-indigo-900 px-6 py-4 flex justify-between items-center">
                  <div className="text-white">
                    <div className="text-3xl font-bold tracking-wider">IndiGo</div>
                    <div className="text-xs mt-1">goIndiGo.in</div>
                  </div>
                </div>

                {/* Main Content */}
                <div className="grid grid-cols-3 border-b-4 border-dashed border-gray-300">
                  {/* Left Section */}
                  <div className="col-span-2 p-6 border-r-2 border-dashed border-gray-300">
                    {/* Passenger Name */}
                    <div className="mb-6">
                      <div className="text-xs text-gray-600 uppercase tracking-wide mb-1">Name</div>
                      <div className="text-2xl font-bold text-gray-900 uppercase tracking-wide">
                        {scannedPassenger.name}
                      </div>
                    </div>

                    {/* Flight Route */}
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">From</div>
                        <div className="text-4xl font-bold text-gray-900">{scannedPassenger.from}</div>
                        <div className="text-sm text-gray-700 mt-1">{scannedPassenger.date}</div>
                      </div>
                      
                      <div className="flex flex-col items-center px-4">
                        <svg className="w-12 h-12 text-indigo-600" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M21,16V14L13,9V3.5A1.5,1.5 0 0,0 11.5,2A1.5,1.5 0 0,0 10,3.5V9L2,14V16L10,13.5V19L8,20.5V22L11.5,21L15,22V20.5L13,19V13.5L21,16Z" />
                        </svg>
                        <div className="text-xs text-gray-500 mt-1">Non-Stop</div>
                      </div>

                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">To</div>
                        <div className="text-4xl font-bold text-gray-900">{scannedPassenger.to}</div>
                        <div className="text-sm text-gray-700 mt-1">{scannedPassenger.date}</div>
                      </div>
                    </div>

                    {/* Flight Details Grid */}
                    <div className="grid grid-cols-4 gap-4 mt-6">
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Flight</div>
                        <div className="text-xl font-bold text-gray-900">{scannedPassenger.flight}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Date</div>
                        <div className="text-lg font-semibold text-gray-900">{scannedPassenger.date.split(',')[1]?.trim()}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Boarding Time</div>
                        <div className="text-lg font-bold text-indigo-700">{scannedPassenger.boarding}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Departure Time</div>
                        <div className="text-lg font-semibold text-gray-900">{scannedPassenger.departure}</div>
                      </div>
                    </div>

                    {/* Bottom Row */}
                    <div className="grid grid-cols-4 gap-4 mt-6 pt-4 border-t border-gray-200">
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Seat Number</div>
                        <div className="text-2xl font-bold text-gray-900">{scannedPassenger.seat}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Gate</div>
                        <div className="text-2xl font-bold text-gray-900">{scannedPassenger.gate}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Class</div>
                        <div className="text-lg font-semibold text-gray-900">Q</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Sequence</div>
                        <div className="text-lg font-semibold text-gray-900">{Math.floor(Math.random() * 200) + 1}</div>
                      </div>
<div className="flex items-center gap-4 mt-4">
  {/* QR */}
  <div className="bg-white p-2 rounded">
    <QRCodeCanvas
      value={scannedPassenger.qr}
      size={90}
      bgColor="#ffffff"
      fgColor="#000000"
      level="H"
    />
  </div>

  {/* BARCODE */}
  <div className="bg-white p-2 rounded">
    <Barcode
      value={`${scannedPassenger.passport}|${scannedPassenger.pnr}`}
      format="CODE128"
      width={1.2}
      height={50}
      displayValue={false}
    />
  </div>
</div>
                    </div>
                  </div>
                  
                  {/* Right Section - Tear-off Stub */}
                  <div className="p-6 bg-gray-50">
                    <div className="text-xs text-gray-600 uppercase font-semibold mb-4 text-center">Boarding Pass</div>
                    
                    <div className="mb-4">
                      <div className="text-xs text-gray-600 uppercase mb-1">Name</div>
                      <div className="text-sm font-bold text-gray-900 uppercase break-words">
                        {scannedPassenger.name}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-4">
                      <div className="text-xs text-gray-600 uppercase mb-1">From</div>
                      <div className="text-sm font-bold text-gray-900">{scannedPassenger.from}</div>
                      <div className="text-xs text-gray-600 uppercase mb-1">To</div>
                      <div className="text-sm font-bold text-gray-900">{scannedPassenger.to}</div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-4">
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Flight</div>
                        <div className="text-sm font-bold text-gray-900">{scannedPassenger.flight}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Date</div>
                        <div className="text-sm font-semibold text-gray-900">{scannedPassenger.date.split(',')[1]?.trim()}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-4">
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Boarding</div>
                        <div className="text-sm font-bold text-indigo-700">{scannedPassenger.boarding}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Departure</div>
                        <div className="text-sm font-semibold text-gray-900">{scannedPassenger.departure}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-4">
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Seat</div>
                        <div className="text-xl font-bold text-gray-900">{scannedPassenger.seat}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-600 uppercase mb-1">Gate</div>
                        <div className="text-xl font-bold text-gray-900">{scannedPassenger.gate}</div>
                      </div>
                    </div>
                    <div className="bg-white p-2 rounded flex justify-center mt-4">
  <QRCodeCanvas
    value={scannedPassenger.qr}
    size={90}
    bgColor="#ffffff"
    fgColor="#000000"
    level="H"
  />
</div>
                  </div>
                </div>

                {/* Bottom Info Section */}
                <div className="px-6 py-4 bg-gray-100">
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-gray-600">PNR: </span>
                      <span className="font-mono font-bold text-gray-900">{scannedPassenger.pnr}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Passport: </span>
                      <span className="font-mono font-bold text-gray-900">{scannedPassenger.passport}</span>
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-gray-600">
                    Please be at the gate 20 minutes before departure. This boarding pass is valid only for the passenger named above.
                  </div>
                </div>
              </div>

              {/* Action Buttons - Hidden when printing */}
              <div className="flex gap-4 mt-6 print:hidden">
                <button
                  onClick={() => window.print()}
                  className="flex-1 bg-indigo-600 text-white py-4 rounded-xl font-semibold hover:bg-indigo-700 transition-colors shadow-lg flex items-center justify-center"
                >
                  <Printer className="w-5 h-5 mr-2" />
                  Print Boarding Pass
                </button>
                <button
                  onClick={() => {
                    if (screen === 'individual-boarding-pass' && participants.length > 0) {
                      setScreen('details');
                    } else {
                      resetSystem();
                    }
                  }}
                  className="flex-1 bg-gray-600 text-white py-4 rounded-xl font-semibold hover:bg-gray-700 transition-colors shadow-lg"
                >
                  {screen === 'individual-boarding-pass' && participants.length > 0 ? 'Back to Details' : 'Done'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Gate Scan Screen */}
        {screen === "gate-scan" && (
          <div className="min-h-screen flex items-center justify-center bg-black">
            <div className="bg-white p-10 rounded-xl shadow-xl w-full max-w-md text-center">
              <h2 className="text-2xl font-bold mb-6">Gate Verification</h2>

              {/* Hidden Scanner Input */}
                      <input
                        type="text"
                        autoFocus
                        value={scannedCode}
                        onChange={(e) => setScannedCode(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && scannedCode) {
                            setVerifyResult(null);
                            handleScan(scannedCode);
                          }
                        }}
                        className="opacity-0 absolute"
                      />

              <p className="text-gray-600 mb-4">Scan Boarding Pass Barcode</p>

              {/* Show scanned value */}
              {scannedCode && (
                <div className="bg-gray-100 p-4 rounded-lg font-mono text-sm break-all">
                  {scannedCode}
                </div>
              )}

              {/* VERIFY BUTTON – only after scan */}
              {scannedCode && (
                <button
                  onClick={verifyPassenger}
                  className="mt-6 w-full bg-green-600 text-white py-3 rounded-lg font-bold hover:bg-green-700"
                >
                  VERIFY
                </button>
              )}

              {/* RESULT */}
              {verifyResult === "verified" && (
                <p className="mt-4 text-green-600 font-bold text-lg">✅ VERIFIED – Gate Open</p>
              )}

              {verifyResult === "invalid" && (
                <p className="mt-4 text-red-600 font-bold text-lg">❌ INVALID PASS</p>
              )}
            </div>
          </div>
        )}

        {/* Master QR Screen */}
        {screen === "master-qr" && (
          <div className="bg-white rounded-2xl shadow-xl p-8 mt-8">
            <button
              onClick={resetSystem}
              className="flex items-center text-indigo-600 hover:text-indigo-800 mb-6"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Back to Home
            </button>

            <h2 className="text-3xl font-bold text-gray-800 mb-6 text-center">
              Master QR Code
            </h2>

            <div className="bg-gradient-to-br from-indigo-50 to-blue-50 p-8 rounded-xl mb-6">
              <div className="bg-white p-6 rounded-lg inline-block mx-auto">
                <div className="text-center">
                  <QRCodeCanvas
                    value={getQRCodeUrl(`/join/${masterQRCode}`)}
                    size={200}
                    bgColor="#ffffff"
                    fgColor="#4f46e5"
                    level="H"
                    includeMargin={true}
                  />
                  <p className="text-center mt-4 font-mono text-lg font-semibold">
                    {masterQRCode}
                  </p>
                  <p className="text-center mt-2 text-xs text-gray-500 break-all px-2">
                    {getQRCodeUrl(`/join/${masterQRCode}`)}
                  </p>
                </div>
              </div>
              <p className="text-center mt-4 text-gray-600">
                Scan this QR code with your mobile device
              </p>
              <p className="text-center mt-2 text-sm text-gray-500">
                Make sure your mobile device is on the same Wi-Fi network
              </p>
            </div>

            {/* Live Participants */}
            <div className="mb-6">
              <h3 className="text-xl font-semibold text-gray-800 mb-4">
                Live Status - Participants ({participants.length})
              </h3>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {participants.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">
                    No participants yet. Waiting for scans...
                  </p>
                ) : (
                  participants.map((p) => (
                    <div
                      key={p.id}
                      className="bg-green-50 border border-green-200 p-4 rounded-lg flex items-center"
                    >
                      <Check className="w-5 h-5 text-green-600 mr-3" />
                      <div>
                        <p className="font-semibold text-gray-800">
                          Passport: {p.passport}
                        </p>
                        <p className="text-sm text-gray-600">
                          PNR: {p.pnr} • Joined at {p.joinedAt}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="mt-4">
              <button
                onClick={finishGrouping}
                className="w-full bg-indigo-600 text-white py-4 rounded-xl font-semibold text-lg hover:bg-indigo-700 transition-colors shadow-lg"
              >
                Finish & View Details
              </button>
            </div>
          </div>
        )}
        

        {/* Form Screen */}
        {screen === "form" && (
          <div className="bg-white rounded-2xl shadow-xl p-8 mt-8 max-w-md mx-auto">
            <button
              onClick={() => setScreen(masterQRCode ? "master-qr" : "home")}
              className="flex items-center text-indigo-600 hover:text-indigo-800 mb-6"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Back
            </button>

            <h2 className="text-3xl font-bold text-gray-800 mb-6 text-center">
              Enter Your Details
            </h2>

            <div className="space-y-6">
              <div>
                <label className="block text-gray-700 font-semibold mb-2">
                  Passport Number
                </label>
                <input
                  type="text"
                  value={formData.passport}
                  onChange={(e) =>
                    setFormData({ ...formData, passport: e.target.value })
                  }
                  placeholder="e.g., A12345678"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-gray-700 font-semibold mb-2">
                  PNR Status
                </label>
                <input
                  type="text"
                  value={formData.pnr}
                  onChange={(e) =>
                    setFormData({ ...formData, pnr: e.target.value })
                  }
                  placeholder="e.g., ABC123"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  required
                />
              </div>

              <button
                onClick={handleFormSubmit}
                className="w-full bg-indigo-600 text-white py-4 rounded-xl font-semibold text-lg hover:bg-indigo-700 transition-colors shadow-lg"
              >
                Save & Join Group
              </button>
            </div>
          </div>
        )}

        {/* Details Screen - Shows all participants with print options */}
        {screen === "details" && (
          <div className="bg-white rounded-2xl shadow-xl p-8 mt-8">
            <button
              onClick={() => setScreen("master-qr")}
              className="flex items-center text-indigo-600 hover:text-indigo-800 mb-6"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Back to QR Code
            </button>

            <h2 className="text-3xl font-bold text-gray-800 mb-2 text-center">
              Group Details
            </h2>
            <p className="text-center text-gray-600 mb-8">
              Group ID: <span className="font-mono font-semibold">{masterQRCode}</span>
            </p>

            {participants.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500 text-lg">No participants found</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-indigo-50 p-4 rounded-lg mb-6">
                  <p className="text-lg font-semibold text-gray-800">
                    Total Passengers: {participants.length}
                  </p>
                </div>

                {participants.map((passenger, index) => (
                  <div
                    key={passenger.id || index}
                    className="border-2 border-gray-200 rounded-xl p-6 hover:shadow-lg transition-shadow"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center mb-2">
                          <User className="w-5 h-5 text-indigo-600 mr-2" />
                          <h3 className="text-xl font-bold text-gray-800">
                            Passenger {index + 1}
                          </h3>
                        </div>
                        <div className="grid grid-cols-2 gap-4 mt-4">
                          <div>
                            <p className="text-sm text-gray-600 mb-1">Name</p>
                            <p className="font-semibold text-gray-800">
                              {passenger.name || "N/A"}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600 mb-1">Passport Number</p>
                            <p className="font-mono font-semibold text-gray-800">
                              {passenger.passport}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600 mb-1">PNR</p>
                            <p className="font-mono font-semibold text-gray-800">
                              {passenger.pnr}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600 mb-1">Status</p>
                            <span
                              className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${
                                passenger.status === "finished"
                                  ? "bg-green-100 text-green-800"
                                  : "bg-yellow-100 text-yellow-800"
                              }`}
                            >
                              {passenger.status === "finished" ? "Completed" : "In Progress"}
                            </span>
                          </div>
                          {passenger.joinedAt && (
                            <div className="col-span-2">
                              <p className="text-sm text-gray-600 mb-1">Joined At</p>
                              <p className="text-gray-800">{passenger.joinedAt}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-3 mt-4">
                      <button
                        onClick={() => printBoardingPass(passenger)}
                        className="flex-1 bg-indigo-600 text-white py-3 px-6 rounded-xl font-semibold hover:bg-indigo-700 transition-colors shadow-lg flex items-center justify-center"
                      >
                        <Printer className="w-5 h-5 mr-2" />
                        Print Boarding Pass
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-8 flex gap-4">
              <button
                onClick={resetSystem}
                className="flex-1 bg-gray-600 text-white py-4 rounded-xl font-semibold text-lg hover:bg-gray-700 transition-colors shadow-lg"
              >
                Start New Group
              </button>
              <button
                onClick={() => window.print()}
                className="flex-1 bg-indigo-600 text-white py-4 rounded-xl font-semibold text-lg hover:bg-indigo-700 transition-colors shadow-lg flex items-center justify-center"
              >
                <Printer className="w-5 h-5 mr-2" />
                Print All
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}