
import TrialExpiry from "./TrialExpiry";
import { useState } from "react";
import {
  LayoutDashboard,
  CreditCard,
  ChartNoAxesCombined,
  Upload,
  Bell,
  Settings,
  Search,
  ShieldCheck,
  Wallet,
  CalendarDays
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  Tooltip
} from "recharts";

import "./App.css";

const spendingData = [
  { month: "Jul", amount: 850 },
  { month: "Aug", amount: 1100 },
  { month: "Sep", amount: 950 },
  { month: "Oct", amount: 1400 },
  { month: "Nov", amount: 1200 },
  { month: "Dec", amount: 1650 }
];

function formatDate(dateString) {
  if (!dateString) return "Unavailable";

  const date = new Date(`${dateString}T00:00:00`);

  if (Number.isNaN(date.getTime())) return "Unavailable";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function App() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleUpload = async () => {
    if (!selectedFile) {
      setMessage("Please select a CSV file first.");
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".csv")) {
      setMessage("Please upload a valid CSV file.");
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      setMessage("Analyzing your statement...");
      setLoading(true);

      const response = await fetch(
        "https://subsleuth-ai-api.onrender.com/api/upload",
        {
          method: "POST",
          body: formData
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Upload failed");
      }

      setAnalysis(result);
      setMessage("Statement analyzed successfully!");

    } catch (error) {
      setMessage(error.message || "Unable to connect to backend.");
    } finally {
      setLoading(false);
    }
  };

  const monthlySpend = analysis
    ? analysis.monthly_recurring_spend
    : null;

  const subscriptionCount = analysis
    ? analysis.subscription_count
    : null;

  const priceAlertCount = analysis
    ? analysis.price_alert_count ?? analysis.price_alerts?.length ?? 0
    : 0;

  const detectedSubscriptions = analysis?.subscriptions || [];
  const priceAlerts = analysis?.price_alerts || [];
  const potentialOverlaps = analysis?.potential_overlaps || [];
  const upcomingPayments = analysis?.upcoming_payments || [];
  const duplicateAlerts = analysis?.duplicate_alerts || [];

  const potentialReviewAmount = potentialOverlaps.reduce(
    (total, overlap) => {
      const categoryTotal = (overlap.services || []).reduce(
        (sum, service) =>
          sum + Number(service.monthly_estimate ?? service.amount ?? 0),
        0
      );
      return total + categoryTotal;
    },
    0
  );

  const annualReviewAmount = potentialReviewAmount * 12;

  return (
    <div className="app-container">

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">S</div>
          <h2>SubSleuth <span>AI</span></h2>
        </div>

        <p className="menu-label">WORKSPACE</p>

        <nav>
          <a className="nav-item active">
            <LayoutDashboard size={19} />Dashboard
          </a>
          <a className="nav-item">
            <CreditCard size={19} />Subscriptions
          </a>
          <a className="nav-item">
            <ChartNoAxesCombined size={19} />Analytics
          </a>
          <a className="nav-item">
            <Upload size={19} />Upload Statement
          </a>
        </nav>

        <p className="menu-label settings-label">PREFERENCES</p>

        <nav>
          <a className="nav-item">
            <Bell size={19} />Alerts
          </a>
          <a className="nav-item">
            <Settings size={19} />Settings
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="security-icon">
            <ShieldCheck size={20} />
          </div>
          <div>
            <strong>Your data is private</strong>
            <p>Secure financial analysis</p>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">

        {/* TOP BAR */}
        <header className="topbar">
          <div>
            <h2>Dashboard</h2>
            <p>Welcome to your financial detective.</p>
          </div>

          <div className="top-actions">
            <button className="icon-button">
              <Search size={19} />
            </button>
            <button className="icon-button">
              <Bell size={19} />
            </button>
            <div className="avatar">B</div>
          </div>
        </header>

        {/* UPLOAD */}
        <section
          className="panel"
          style={{ padding: "25px", marginBottom: "25px" }}
        >
          <h2>Upload Bank Statement</h2>
          <p>Select your bank or UPI transaction CSV file.</p>

          <input
            type="file"
            accept=".csv"
            onChange={(e) => {
              setSelectedFile(e.target.files[0]);
              setMessage("");
            }}
          />

          <button
            onClick={handleUpload}
            disabled={loading}
            style={{
              padding: "12px 22px",
              marginLeft: "12px",
              background: "#9271ff",
              color: "white",
              border: "none",
              borderRadius: "8px",
              cursor: "pointer"
            }}
          >
            {loading ? "Analyzing..." : "Analyze Statement"}
          </button>

          {message && <p>{message}</p>}
        </section>

        {/* ANALYSIS RESULTS */}
        {analysis && (
          <section
            className="panel"
            style={{ padding: "25px", marginBottom: "25px" }}
          >
            <h2>Statement Analysis Results</h2>

            <div className="stats-grid">
              <div className="stat-card">
                <span>Detected Subscriptions</span>
                <h2>{subscriptionCount}</h2>
              </div>

              <div className="stat-card">
                <span>Monthly Recurring Spend</span>
                <h2>
                  ₹{Number(monthlySpend).toLocaleString("en-IN")}
                </h2>
              </div>

              <div className="stat-card">
                <span>Price Alerts</span>
                <h2>{priceAlertCount}</h2>
              </div>
            </div>

            <h3>Detected Services</h3>

            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>MERCHANT</th>
                    <th>FREQUENCY</th>
                    <th>AMOUNT</th>
                    <th>MONTHLY ESTIMATE</th>
                    <th>STATUS</th>
                  </tr>
                </thead>

                <tbody>
                  {detectedSubscriptions.length > 0 ? (
                    detectedSubscriptions.map((item, index) => (
                      <tr key={index}>
                        <td>{item.merchant}</td>
                        <td>{item.frequency}</td>
                        <td>₹{item.amount}</td>
                        <td>₹{item.monthly_estimate}</td>
                        <td>
                          <span
                            className={`status ${
                              item.price_increased ? "review" : "active"
                            }`}
                          >
                            {item.price_increased
                              ? "Price Increased"
                              : "Normal"}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5">
                        No recurring subscriptions detected.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* DUPLICATE TRANSACTION ALERTS */}
        {analysis && (
          <section
            className="panel"
            style={{ padding: "25px", marginBottom: "25px" }}
          >
            <div className="panel-heading">
              <div>
                <h2>Duplicate Transaction Alerts</h2>
                <p>
                  Similar charges from the same merchant within 3 days
                </p>
              </div>

              <span className="ai-badge">
                SMART DETECTION
              </span>
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <span>Transactions to Review</span>
                <h2>{duplicateAlerts.length}</h2>
              </div>
            </div>

            {duplicateAlerts.length > 0 ? (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>MERCHANT</th>
                      <th>TRANSACTION DATES</th>
                      <th>COUNT</th>
                      <th>AMOUNTS</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>

                  <tbody>
                    {duplicateAlerts.map((item, index) => (
                      <tr key={index}>
                        <td>
                          <strong>{item.merchant}</strong>
                        </td>

                        <td>
                          {(item.dates || []).length > 0
                            ? item.dates.map(formatDate).join(", ")
                            : item.month}
                        </td>

                        <td>{item.count}</td>

                        <td>
                          {(item.amounts || []).map((amount, i) => (
                            <span key={i}>
                              ₹{Number(amount).toLocaleString("en-IN")}
                              {i < item.amounts.length - 1 ? ", " : ""}
                            </span>
                          ))}
                        </td>

                        <td>
                          <span className="status review">
                            Review Required
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ marginTop: "20px", color: "#72dbae" }}>
                No similar repeated charges detected within 3 days.
              </p>
            )}

            <div
              style={{
                marginTop: "18px",
                padding: "15px",
                borderRadius: "10px",
                background: "rgba(146, 113, 255, 0.08)",
                border: "1px solid rgba(146, 113, 255, 0.20)"
              }}
            >
              <strong>How does smart detection work?</strong>

              <p style={{
                marginTop: "8px",
                color: "#b8b1d0",
                fontSize: "13px",
                lineHeight: "1.8"
              }}>
                Transactions are flagged when the merchant matches,
                the amounts are within ₹1 or 1% of each other
                (whichever is greater), and the payment dates are
                within 3 days.
              </p>

              <p style={{
                marginTop: "8px",
                color: "#ffc078",
                fontSize: "13px",
                lineHeight: "1.8"
              }}>
                These are potentially duplicate charges, not confirmed
                duplicates. Repeated payments may be legitimate.
                Check the dates and amounts with your bank before
                reporting a problem.
              </p>
            </div>
          </section>
        )}

        {/* PRICE HIKE ANALYSIS */}
        {analysis && (
          <section
            className="panel"
            style={{ padding: "25px", marginBottom: "25px" }}
          >
            <div className="panel-heading">
              <div>
                <h2>Price Hike Analysis</h2>
                <p>Track subscription price changes</p>
              </div>

              <span className="status review">
                {priceAlerts.length} Alert(s)
              </span>
            </div>

            {priceAlerts.length > 0 ? (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>SERVICE</th>
                      <th>PREVIOUS PRICE</th>
                      <th>CURRENT PRICE</th>
                      <th>PRICE INCREASE</th>
                      <th>INCREASE %</th>
                    </tr>
                  </thead>

                  <tbody>
                    {priceAlerts.map((item, index) => (
                      <tr key={index}>
                        <td>
                          <strong>{item.merchant}</strong>
                        </td>

                        <td>
                          ₹{Number(item.previous_amount).toLocaleString("en-IN")}
                        </td>

                        <td>
                          ₹{Number(item.latest_amount).toLocaleString("en-IN")}
                        </td>

                        <td className="price-increase">
                          +₹{Number(item.increase_amount).toLocaleString("en-IN")}
                        </td>

                        <td className="price-increase">
                          +{item.increase_percentage}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ marginTop: "20px", color: "#72dbae" }}>
                No subscription price increases detected.
              </p>
            )}
          </section>
        )}

        {/* POTENTIAL OVERLAPS */}
        {analysis && (
          <section
            className="panel overlap-section"
            style={{ padding: "25px", marginBottom: "25px" }}
          >
            <div className="panel-heading">
              <div>
                <h2>Potential Subscription Overlaps</h2>
                <p>Identify multiple subscriptions in similar categories</p>
              </div>

              <span className="ai-badge">
                SMART DETECTION
              </span>
            </div>

            {potentialOverlaps.length > 0 ? (
              potentialOverlaps.map((overlap, index) => (
                <div
                  className="overlap-card"
                  key={index}
                  style={{
                    padding: "18px",
                    marginTop: "15px",
                    borderRadius: "12px",
                    background: "rgba(146, 113, 255, 0.10)",
                    border: "1px solid rgba(146, 113, 255, 0.25)"
                  }}
                >
                  <h3>{overlap.category}</h3>
                  <p>{overlap.message}</p>

                  {(overlap.services || []).map((service, i) => (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        padding: "8px 0",
                        borderBottom: "1px solid rgba(255,255,255,0.08)"
                      }}
                    >
                      <span>{service.merchant}</span>
                      <strong>
                        ₹{Number(
                          service.monthly_estimate ?? service.amount ?? 0
                        ).toLocaleString("en-IN")}
                      </strong>
                    </div>
                  ))}

                  <p style={{
                    marginTop: "12px",
                    color: "#ffc078",
                    fontSize: "13px"
                  }}>
                    Similar categories do not necessarily mean duplicate subscriptions.
                  </p>
                </div>
              ))
            ) : (
              <p style={{ marginTop: "20px", color: "#72dbae" }}>
                No potential overlaps detected in this statement.
              </p>
            )}
          </section>
        )}

        {/* SAVINGS CALCULATOR */}
        {analysis && (
          <section
            className="panel"
            style={{ padding: "25px", marginBottom: "25px" }}
          >
            <div className="panel-heading">
              <div>
                <h2>Potential Savings Calculator</h2>
                <p>Estimate spending that could be reviewed</p>
              </div>

              <span className="ai-badge">SMART SAVINGS</span>
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <span>Monthly Review Amount</span>
                <h2>
                  ₹{potentialReviewAmount.toLocaleString("en-IN")}
                </h2>
              </div>

              <div className="stat-card">
                <span>Annual Review Amount</span>
                <h2>
                  ₹{annualReviewAmount.toLocaleString("en-IN")}
                </h2>
              </div>
            </div>

            <p style={{ marginTop: "15px", color: "#b8b1d0" }}>
              These amounts represent subscriptions in potentially
              overlapping categories. They are not guaranteed savings.
            </p>
          </section>
        )}

        {/* CANCELLATION GUIDANCE */}
        {analysis && (
          <section
            className="panel"
            style={{ padding: "25px", marginBottom: "25px" }}
          >
            <div className="panel-heading">
              <div>
                <h2>Cancellation Guidance</h2>
                <p>Steps to review and cancel unwanted subscriptions</p>
              </div>

              <span className="ai-badge">SMART GUIDE</span>
            </div>

            {detectedSubscriptions.map((item, index) => (
              <div
                key={index}
                style={{
                  padding: "18px",
                  marginTop: "15px",
                  borderRadius: "12px",
                  background: "rgba(146, 113, 255, 0.10)",
                  border: "1px solid rgba(146, 113, 255, 0.25)"
                }}
              >
                <h3>{item.merchant}</h3>

                <p>
                  Monthly amount: ₹{Number(
                    item.monthly_estimate ?? item.amount ?? 0
                  ).toLocaleString("en-IN")}
                </p>

                <ol style={{ lineHeight: "2", paddingLeft: "22px" }}>
                  <li>Open the service's official app or website.</li>
                  <li>Go to Account or Profile settings.</li>
                  <li>Find Membership, Billing, or Subscription settings.</li>
                  <li>Select Manage Subscription or Cancel Subscription.</li>
                  <li>Follow the instructions and confirm cancellation.</li>
                  <li>Save the cancellation confirmation.</li>
                </ol>

                <p style={{ color: "#ffc078", fontSize: "13px" }}>
                  Cancellation steps may differ if you subscribed through another payment provider.
                </p>
              </div>
            ))}

            <p style={{ marginTop: "18px", color: "#b8b1d0" }}>
              SubSleuth AI provides guidance only. It does not cancel
              subscriptions or access your accounts.
            </p>
          </section>
        )}

        {/* UPCOMING PAYMENTS */}
        {analysis && (
          <section
            className="panel"
            style={{ padding: "25px", marginBottom: "25px" }}
          >
            <div className="panel-heading">
              <div>
                <h2>Upcoming Payment Predictions</h2>
                <p>Estimated dates based on recurring transaction history</p>
              </div>

              <span className="ai-badge">PAYMENT TRACKER</span>
            </div>

            {upcomingPayments.length > 0 ? (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>SERVICE</th>
                      <th>LAST PAYMENT</th>
                      <th>NEXT EXPECTED PAYMENT</th>
                      <th>EXPECTED AMOUNT</th>
                      <th>FREQUENCY</th>
                    </tr>
                  </thead>

                  <tbody>
                    {upcomingPayments.map((item, index) => (
                      <tr key={index}>
                        <td>
                          <strong>{item.merchant}</strong>
                        </td>

                        <td>{formatDate(item.latest_payment_date)}</td>

                        <td className="price-increase">
                          {formatDate(item.predicted_next_payment_date)}
                        </td>

                        <td>
                          ₹{Number(item.amount).toLocaleString("en-IN")}
                        </td>

                        <td>{item.frequency}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No upcoming payment predictions are available.</p>
            )}

            <p style={{
              marginTop: "15px",
              color: "#b8b1d0",
              fontSize: "13px"
            }}>
              These dates are estimates. Actual billing dates may differ.
            </p>
          </section>
        )}

        {/* TRIAL EXPIRY */}
        <TrialExpiry />

        {/* WELCOME */}
        <section className="welcome-section">
          <div>
            <p className="eyebrow">YOUR FINANCIAL OVERVIEW</p>

            <h1>
              Find hidden expenses.<br />
              <span>Take control of your money.</span>
            </h1>

            <p className="welcome-description">
              Discover recurring payments and identify subscriptions
              that may be silently draining your wallet.
            </p>
          </div>

          <div className="welcome-art">
            <Wallet size={75} />
            <span className="sparkle">✦</span>
          </div>
        </section>

        {/* DASHBOARD CARDS */}
        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-top">
              <span>Monthly Recurring Spend</span>
              <Wallet size={20} />
            </div>

            <h2>
              {monthlySpend !== null
                ? `₹${Number(monthlySpend).toLocaleString("en-IN")}`
                : "—"}
            </h2>

            <p className="positive">
              {analysis
                ? "Based on uploaded statement"
                : "Upload a statement to calculate"}
            </p>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Active Subscriptions</span>
              <CreditCard size={20} />
            </div>

            <h2>
              {subscriptionCount !== null
                ? String(subscriptionCount).padStart(2, "0")
                : "—"}
            </h2>

            <p className="neutral">
              {analysis
                ? "Detected recurring services"
                : "Waiting for statement"}
            </p>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Price Alerts</span>
              <ChartNoAxesCombined size={20} />
            </div>

            <h2>{analysis ? priceAlertCount : "—"}</h2>

            <p className="positive">
              {analysis
                ? "Price changes to review"
                : "Waiting for statement"}
            </p>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Upcoming Payments</span>
              <CalendarDays size={20} />
            </div>

            <h2>{analysis ? upcomingPayments.length : "—"}</h2>

            <p className="neutral">
              {analysis
                ? "Predicted recurring payments"
                : "Upload a statement to predict"}
            </p>
          </div>
        </section>

        {/* CHART AND INSIGHTS */}
        <section className="content-grid">
          <div className="panel spending-panel">
            <div className="panel-heading">
              <div>
                <h3>Spending Overview</h3>
                <p>Illustrative sample spending trend</p>
              </div>

              <span className="period">Sample preview</span>
            </div>

            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={spendingData}>
                  <defs>
                    <linearGradient
                      id="spendGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#9271ff"
                        stopOpacity={0.4}
                      />
                      <stop
                        offset="100%"
                        stopColor="#9271ff"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>

                  <XAxis
                    dataKey="month"
                    stroke="#77748d"
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip
                    contentStyle={{
                      background: "#211d38",
                      border: "1px solid #40365e",
                      borderRadius: "10px",
                      color: "#fff"
                    }}
                  />

                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#9875ff"
                    strokeWidth={3}
                    fill="url(#spendGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="panel insight-panel">
            <div className="panel-heading">
              <div>
                <h3>AI Insights</h3>
                <p>Things worth your attention</p>
              </div>

              <span className="ai-badge">AI POWERED</span>
            </div>

            <div className="insight-item">
              <div className="insight-symbol warning">!</div>

              <div>
                <strong>Price change to review</strong>

                <p>
                  {analysis
                    ? `${priceAlertCount} subscription price increase(s) detected.`
                    : "Upload a statement to check price changes."}
                </p>
              </div>
            </div>

            <div className="insight-item">
              <div className="insight-symbol success">₹</div>

              <div>
                <strong>Potential savings</strong>

                <p>
                  {analysis
                    ? `₹${potentialReviewAmount.toLocaleString("en-IN")} monthly spending identified for review.`
                    : "Review subscriptions you no longer use."}
                </p>
              </div>
            </div>

            <button className="text-button">
              Explore insights →
            </button>
          </div>
        </section>

        {/* RECENT SUBSCRIPTIONS */}
        <section className="panel subscription-panel">
          <div className="panel-heading">
            <div>
              <h3>Recent Subscriptions</h3>
              <p>Recurring expenses detected from your statement</p>
            </div>

            <span className="view-button">
              {detectedSubscriptions.length} detected
            </span>
          </div>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>SERVICE</th>
                  <th>CATEGORY</th>
                  <th>AMOUNT</th>
                  <th>FREQUENCY</th>
                  <th>STATUS</th>
                </tr>
              </thead>

              <tbody>
                {detectedSubscriptions.length > 0 ? (
                  detectedSubscriptions.map((item, index) => (
                    <tr key={index}>
                      <td>
                        <div className="service-name">
                          <span className="service-icon">
                            <CreditCard size={16} />
                          </span>

                          {item.merchant}
                        </div>
                      </td>

                      <td>Recurring payment</td>

                      <td className="amount">₹{item.amount}</td>

                      <td>{item.frequency}</td>

                      <td>
                        <span
                          className={`status ${
                            item.price_increased ? "review" : "active"
                          }`}
                        >
                          {item.price_increased
                            ? "Price Increased"
                            : "Normal"}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5">
                      {analysis
                        ? "No subscriptions found in this statement."
                        : "Upload a CSV statement to see detected subscriptions."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* FOOTER */}
        <footer>
          <p>© 2026 SubSleuth AI. Smarter spending starts here.</p>

          <p>
            <ShieldCheck size={15} />
            Privacy-first financial intelligence
          </p>
        </footer>

      </main>
    </div>
  );
}

export default App;
