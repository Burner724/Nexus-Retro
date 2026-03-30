import { Toaster } from "sonner";

export default function AppProviders({ children }) {
  return (
    <>
      {children}
      <Toaster
        position="top-right"
        richColors
        theme="dark"
        toastOptions={{
          style: {
            background: "rgba(10, 11, 14, 0.94)",
            border: "1px solid rgba(255,255,255,0.08)",
            color: "#f8fafc"
          }
        }}
      />
    </>
  );
}
