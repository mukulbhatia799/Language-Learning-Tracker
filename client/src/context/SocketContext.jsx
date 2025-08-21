// client/src/context/SocketContext.jsx
import { createContext, useContext, useEffect, useState } from "react";
import { getSocket } from "../socket";
import useAuth from "../hooks/useAuth";

const SocketContext = createContext();

export function SocketProvider({ children }) {

    const { user } = useAuth();
    const [notifications, setNotifications] = useState([]);

    useEffect(() => {
        const s = getSocket();
        if (!s || !user) return;

        const onNotif = (n) => {
        setNotifications((prev) => [n, ...prev]); // prepend new notifications
        };

        s.on("notification:new", onNotif);

        return () => {
        s.off("notification:new", onNotif);
        };
    }, [user]);

    useEffect(() => {
        if (!activePeer) return;
        (async () => {
            const hist = await historyWith(activePeer._id, 60);
            setMsgs(hist); // load once
        })();
    }, [activePeer])


    return (
        <SocketContext.Provider value={{ notifications, setNotifications }}>
        {children}
        </SocketContext.Provider>
    );
}

export const useSocket = () => useContext(SocketContext);
