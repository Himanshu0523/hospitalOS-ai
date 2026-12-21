import { useEffect } from "react";
import { useDispatch } from "react-redux";
import AppRouter from "./router";
import { store } from "./store";
import { bindApiClient } from "../services/apiClient";
import { clearAuth } from "../features/auth/authSlice";

export default function App() {
  const dispatch = useDispatch();

  useEffect(() => {
    bindApiClient({
      getToken: () => store.getState().auth.accessToken,
      onUnauth: () => dispatch(clearAuth()),
    });
  }, [dispatch]);

  return <AppRouter />;
}