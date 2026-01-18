import { createContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import io from "socket.io-client";

const backendUrl = import.meta.env.VITE_BACKEND_URL;
axios.defaults.baseURL = backendUrl;

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [authUser, setAuthUser] = useState(null); // ✅ FIX 1
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [socket, setSocket] = useState(null);

  // ✅ Check auth & connect socket
  const checkAuth = async () => {
    try {
      const { data } = await axios.get("/api/auth/check");
      if (data.success) {
        setAuthUser(data.user);
        connectSocket(data.user);
      }
    } catch (error) {
      console.log(error.message);
    }
  };

  // ✅ Login
  const login = async (state, credentials) => {
    try {
      const { data } = await axios.post(`/api/auth/${state}`, credentials);
      if (data.success) {
        axios.defaults.headers.common["token"] = data.token;
        localStorage.setItem("token", data.token);

        setToken(data.token);
        setAuthUser(data.userData);

        connectSocket(data.userData);
        toast.success(data.message);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  // ✅ Logout
  const logout = async () => {
    localStorage.removeItem("token");
    axios.defaults.headers.common["token"] = null;

    setToken(null);
    setAuthUser(null);
    setOnlineUsers([]);
    
    if (socket) socket.disconnect(); // ✅ FIX 3
    setSocket(null);

    toast.success("Logged out successfully");
  };

  // ✅ Update profile
  const updateProfile = async (body) => {
    try {
      const { data } = await axios.put("/api/auth/update-profile", body);
      if (data.success) {
        setAuthUser(data.user);
        toast.success("Profile updated successfully");
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

 const connectSocket = (userData) => {
  if (!userData || socket?.connected) return;

  const token = localStorage.getItem("token");
  if (!token) return;

  const newSocket = io(backendUrl, {
    autoConnect: false, // ✅ PREVENT premature connection
    auth: {
      token,
    },
  });

  newSocket.connect(); // ✅ connect ONLY after token exists

  newSocket.on("getOnlineUsers", (userIds) => {
    setOnlineUsers(userIds);
  });

  setSocket(newSocket);
};


  // ✅ Init
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common["token"] = token;
      checkAuth();
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        axios,
        authUser,
        onlineUsers,
        socket,
        login,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
