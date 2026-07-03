import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: "MG Style Closet — Tu armario virtual",
  description:
    "Tu armario virtual, tu mejor elección: crea tu avatar 3D, pruébate ropa virtualmente y compra tus prendas favoritas con confianza.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={poppins.variable}>
      <body className="font-sans">
        <Navbar />
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <footer className="border-t border-zinc-200 bg-white py-6 text-center text-sm text-zinc-500">
          MG Style Closet · Tu estilo, tu elección, tu mejor versión · © {new Date().getFullYear()} MG
        </footer>
      </body>
    </html>
  );
}
