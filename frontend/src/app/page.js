"use client";

import { useEffect, useState } from "react";

export default function Home() {
  const [backendData, setBackendData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch("http://localhost:8000/")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Backend request failed");
        }

        return response.json();
      })
      .then((data) => {
        setBackendData(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white p-6">

      <h1 className="text-5xl font-bold text-cyan-400">
        CIPHER
      </h1>

      <p className="mt-3 text-slate-400">
        AI-powered Cybersecurity Monitoring Platform
      </p>

      <div className="mt-10 p-8 rounded-xl border border-slate-700 bg-slate-900 w-full max-w-lg">

        <h2 className="text-xl font-semibold mb-5">
          Backend Connection Status
        </h2>

        {loading && (
          <p className="text-yellow-400">
            Connecting to backend...
          </p>
        )}

        {error && (
          <p className="text-red-400">
            Connection failed: {error}
          </p>
        )}

        {backendData && (
          <div className="space-y-3">
            <p className="text-green-400">
              ● Backend Connected Successfully
            </p>

            <p>
              <span className="text-slate-400">Message:</span>{" "}
              {backendData.message}
            </p>

            <p>
              <span className="text-slate-400">Status:</span>{" "}
              {backendData.status}
            </p>
          </div>
        )}

      </div>

    </main>
  );
}