import React, { useState } from "react";
import { useParams } from "react-router-dom";
import { API_ENDPOINTS, apiCall } from "../config/api";

export default function JoinPage() {
  const { groupId } = useParams();
  const [passport, setPassport] = useState("");
  const [pnr, setPnr] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!passport || !pnr) {
      alert("Please enter passport and PNR");
      return;
    }
    setLoading(true);
    try {
      await apiCall(API_ENDPOINTS.ADD_PASSENGER, {
        method: "POST",
        body: JSON.stringify({
          group_id: groupId,
          passport_no: passport,
          pnr: pnr,
          name: passport,
        }),
      });
      alert("Successfully joined the group!");
      setPassport("");
      setPnr("");
    } catch (err) {
      console.error(err);
      alert(`Could not join group: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-blue-50">
      <div className="bg-white p-8 rounded shadow-lg w-96">
        <h2 className="text-2xl font-bold mb-4 text-center">Join Group</h2>
        <p className="mb-4 text-center font-mono">{groupId}</p>
        <input
          type="text"
          placeholder="Passport Number"
          value={passport}
          onChange={(e) => setPassport(e.target.value)}
          className="w-full border p-2 rounded mb-4"
        />
        <input
          type="text"
          placeholder="PNR"
          value={pnr}
          onChange={(e) => setPnr(e.target.value)}
          className="w-full border p-2 rounded mb-4"
        />
        <button
          onClick={handleSubmit}
          disabled={loading}
          className="w-full bg-indigo-600 text-white py-2 rounded disabled:opacity-60"
        >
          {loading ? "Joining..." : "Join"}
        </button>
      </div>
    </div>
  );
}
