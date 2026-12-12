
import { useState, useEffect } from "react";

function TrialExpiry() {
  const [service, setService] = useState("");
  const [startDate, setStartDate] = useState("");
  const [duration, setDuration] = useState(30);
  const [charge, setCharge] = useState("");

  const [trials, setTrials] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const API_URL = "https://subsleuth-ai-api.onrender.com/api/trials";

  // Load saved trials when dashboard opens
  useEffect(() => {
    loadTrials();
  }, []);

  const loadTrials = async () => {
    try {
      setLoading(true);

      const response = await fetch(API_URL);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load saved trials.");
      }

      setTrials(result.trials || []);
      setMessage("");

    } catch (error) {
      setMessage(
        "Unable to load saved trials. Check whether Flask is running."
      );
    } finally {
      setLoading(false);
    }
  };

  // Add and save a new trial
  const addTrial = async () => {
    if (!service.trim() || !startDate || !duration || charge === "") {
      setMessage("Please fill in all trial details.");
      return;
    }

    if (
      !Number.isFinite(Number(duration)) ||
      Number(duration) < 1 ||
      !Number.isFinite(Number(charge)) ||
      Number(charge) < 0
    ) {
      setMessage("Please enter valid duration and charge values.");
      return;
    }

    const newTrial = {
      service: service.trim(),
      start_date: startDate,
      duration_days: Number(duration),
      expected_charge: Number(charge)
    };

    try {
      setLoading(true);
      setMessage("Saving trial...");

      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          trial: newTrial
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save trial.");
      }

      setTrials(result.trials || []);
      setMessage("Trial saved successfully!");

      setService("");
      setStartDate("");
      setDuration(30);
      setCharge("");

    } catch (error) {
      setMessage(error.message || "Unable to connect to backend.");
    } finally {
      setLoading(false);
    }
  };

  // Delete trial permanently from database
  const deleteTrial = async (trialId) => {
    if (!trialId) {
      setMessage("Trial ID is missing.");
      return;
    }

    try {
      setLoading(true);
      setMessage("Deleting trial...");

      const response = await fetch(
        `${API_URL}/${trialId}`,
        {
          method: "DELETE"
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to delete trial.");
      }

      setTrials(previous =>
        previous.filter(trial => trial.id !== trialId)
      );

      setMessage("Trial deleted successfully.");

    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Reset input fields
  const resetForm = () => {
    setService("");
    setStartDate("");
    setDuration(30);
    setCharge("");
    setMessage("");
  };

  // Status colors
  const getStatusColor = (status) => {
    const value = String(status || "").toLowerCase();

    if (value.includes("expired")) return "#ff6b6b";
    if (value.includes("today")) return "#ff5c75";
    if (value.includes("soon")) return "#ffb84d";

    return "#54d6a0";
  };

  return (
    <section
      className="panel"
      style={{
        padding: "25px",
        marginBottom: "25px"
      }}
    >
      <h2>Free Trial Expiry Detection</h2>

      <p>
        Track free trials and get reminders before expected charges.
      </p>

      {/* Trial input form */}
      <div style={{
        display: "grid",
        gap: "15px",
        maxWidth: "500px",
        marginTop: "20px"
      }}>

        <label>
          Service Name
          <input
            type="text"
            placeholder="Example: Netflix"
            value={service}
            onChange={e => setService(e.target.value)}
            style={inputStyle}
          />
        </label>

        <label>
          Trial Start Date
          <input
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            style={inputStyle}
          />
        </label>

        <label>
          Trial Duration (Days)
          <input
            type="number"
            min="1"
            value={duration}
            onChange={e => setDuration(e.target.value)}
            style={inputStyle}
          />
        </label>

        <label>
          Expected Subscription Charge (₹)
          <input
            type="number"
            min="0"
            value={charge}
            onChange={e => setCharge(e.target.value)}
            style={inputStyle}
          />
        </label>

        <div style={{
          display: "flex",
          gap: "10px"
        }}>
          <button
            onClick={addTrial}
            disabled={loading}
            style={{
              ...buttonStyle,
              opacity: loading ? 0.6 : 1
            }}
          >
            {loading ? "Please wait..." : "Check Trial Expiry"}
          </button>

          <button
            onClick={resetForm}
            disabled={loading}
            style={resetStyle}
          >
            Reset
          </button>
        </div>
      </div>

      {/* Status message */}
      {message && (
        <p style={{
          marginTop: "15px",
          color: "#c9baff"
        }}>
          {message}
        </p>
      )}

      {/* Saved trial results */}
      <div style={{ marginTop: "25px" }}>
        <h3>Saved Trial Analysis Results</h3>

        {loading && trials.length === 0 && (
          <p>Loading saved trials...</p>
        )}

        {!loading && trials.length === 0 && (
          <p style={{ color: "#b8b1d0" }}>
            No saved trials yet. Add your first trial above.
          </p>
        )}

        {trials.length > 0 && (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>SERVICE</th>
                  <th>EXPIRY DATE</th>
                  <th>DAYS LEFT</th>
                  <th>REMINDER</th>
                  <th>EXPECTED CHARGE</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>

              <tbody>
                {trials.map(trial => (
                  <tr key={trial.id}>
                    <td>{trial.service}</td>

                    <td>{trial.expiry_date}</td>

                    <td>{trial.days_left} days</td>

                    <td style={{
                      minWidth: "220px",
                      maxWidth: "300px",
                      whiteSpace: "normal",
                      color: getStatusColor(trial.status)
                    }}>
                      {trial.alert || "No reminder available"}
                    </td>

                    <td>
                      ₹{Number(
                        trial.expected_charge
                      ).toLocaleString("en-IN")}
                    </td>

                    <td>
                      <span style={{
                        color: getStatusColor(trial.status),
                        fontWeight: "bold"
                      }}>
                        {trial.status}
                      </span>
                    </td>

                    <td>
                      <button
                        onClick={() => deleteTrial(trial.id)}
                        disabled={loading}
                        style={deleteStyle}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p style={{
        marginTop: "12px",
        color: "#b8b1d0"
      }}>
        Trial information is stored in your local SQLite database.
        Expiry dates and reminders are estimates. Confirm actual
        billing dates with the service provider.
      </p>

    </section>
  );
}

const inputStyle = {
  display: "block",
  width: "100%",
  padding: "12px",
  marginTop: "8px",
  borderRadius: "8px",
  border: "1px solid #40365e",
  background: "#211d38",
  color: "white"
};

const buttonStyle = {
  flex: 1,
  padding: "12px",
  background: "#9271ff",
  color: "white",
  border: "none",
  borderRadius: "8px",
  cursor: "pointer"
};

const resetStyle = {
  padding: "12px 18px",
  background: "#40365e",
  color: "white",
  border: "none",
  borderRadius: "8px",
  cursor: "pointer"
};

const deleteStyle = {
  background: "#ff5c75",
  color: "white",
  border: "none",
  padding: "7px 12px",
  borderRadius: "6px",
  cursor: "pointer"
};

export default TrialExpiry;
