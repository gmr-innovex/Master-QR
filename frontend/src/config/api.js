// API Configuration
// Dynamically determine API URL based on current hostname
// This allows the app to work when accessed from mobile devices on the same network
const getApiBaseUrl = () => {
  // If environment variable is set, use it
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }
  
  // Otherwise, use the current hostname with port 8000
  // This works for both localhost and network IP addresses
  const hostname = window.location.hostname;
  
  // Normalize localhost and IPv6 localhost to 127.0.0.1 for consistency
  // This ensures the backend (which listens on IPv4) can be reached
  const apiHost = (hostname === 'localhost' || hostname === '[::1]' || hostname === '::1') 
    ? '127.0.0.1' 
    : hostname;
  
  return `http://${apiHost}:8000`;
};

const API_BASE_URL = getApiBaseUrl();

// Log the API base URL for debugging
console.log('API Base URL:', API_BASE_URL);

export const API_ENDPOINTS = {
  // Group endpoints
  CREATE_GROUP: `${API_BASE_URL}/group/create`,
  GET_ALL_GROUPS: `${API_BASE_URL}/group/all`,
  
  // Passenger endpoints
  ADD_PASSENGER: `${API_BASE_URL}/passenger/add`,
  GET_PASSENGERS_BY_GROUP: (groupId) => `${API_BASE_URL}/passenger/group/${groupId}`,
  FINISH_PASSENGER: (passportNo) => `${API_BASE_URL}/passenger/finish/${passportNo}`,
};

// Helper function to make API calls
export const apiCall = async (url, options = {}) => {
  console.log('Making API call to:', url);
  try {
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });

    console.log('API response status:', response.status);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: 'Unknown error' }));
      throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('API call failed:', error);
    console.error('Failed URL:', url);
    // Provide more helpful error messages
    if (error.message === 'Failed to fetch' || error.name === 'TypeError') {
      throw new Error(`Cannot connect to backend server at ${API_BASE_URL}. Make sure the backend is running on port 8000.`);
    }
    throw error;
  }
};

// Get the network-accessible URL for QR codes
// When accessed from localhost, use the network IP so mobile devices can scan
export const getQRCodeUrl = (path = '') => {
  const hostname = window.location.hostname;
  const port = window.location.port || '5175';
  
  // If accessed from localhost/127.0.0.1, use network IP for QR codes
  // This allows mobile devices on the same network to scan and access
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1') {
    // Use environment variable if set, otherwise use common network IP
    const networkIP = import.meta.env.VITE_NETWORK_IP || '172.27.22.158';
    return `http://${networkIP}:${port}${path}`;
  }
  
  // Otherwise use the current hostname
  return `http://${hostname}:${port}${path}`;
};

export default API_BASE_URL;

