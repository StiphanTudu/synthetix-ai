import "./globals.css";

export const metadata = {
  title: "SynthetixCore AI",
  description: "Streaming AI Assistant with Smart Typo Understanding",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-neutral-950 text-neutral-100 antialiased">
        {children}
      </body>
    </html>
  );
}
