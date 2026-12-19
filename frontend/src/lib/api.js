// Centralized backend API configuration
const API_BASE_URL = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");


// Fetch security events
export async function getSecurityEvents() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/events/`);

        if (!response.ok) {
            throw new Error("Failed to fetch security events");
        }

        return await response.json();

    } catch (error) {
        console.error("API Error:", error);
        throw error;
    }
}


// Fetch security alerts
export async function getAlerts() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/alerts/`);

        if (!response.ok) {
            throw new Error("Failed to fetch alerts");
        }

        return await response.json();

    } catch (error) {
        console.error("Alerts API Error:", error);
        throw error;
    }
}


// Update alert status
export async function updateAlertStatus(alertId, status) {
    try {
        const response = await fetch(
            `${API_BASE_URL}/api/alerts/${alertId}/status?status=${encodeURIComponent(status)}`,
            {
                method: "PATCH"
            }
        );

        if (!response.ok) {
            throw new Error("Failed to update alert status");
        }

        return await response.json();

    } catch (error) {
        console.error("Update Alert Error:", error);
        throw error;
    }
}


// Trigger detection engine
export async function runDetection() {
    try {
        const response = await fetch(
            `${API_BASE_URL}/api/detection/run`,
            {
                method: "POST"
            }
        );

        if (!response.ok) {
            throw new Error("Failed to run detection");
        }

        return await response.json();

    } catch (error) {
        console.error("Detection Error:", error);
        throw error;
    }
}


// Trigger ML anomaly detection
export async function runMLAnalysis() {
    try {
        const response = await fetch(
            `${API_BASE_URL}/api/ml/analyze`,
            {
                method: "POST"
            }
        );

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));

            throw new Error(
                errorData.detail || "Failed to run ML analysis"
            );
        }

        return await response.json();

    } catch (error) {
        console.error("ML Analysis Error:", error);
        throw error;
    }
}


// Fetch dashboard statistics
export async function getDashboardStats() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/dashboard/stats`);

        if (!response.ok) {
            throw new Error("Failed to fetch dashboard statistics");
        }

        return await response.json();

    } catch (error) {
        console.error("Dashboard API Error:", error);
        throw error;
    }
}