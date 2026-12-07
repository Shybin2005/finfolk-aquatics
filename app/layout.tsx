import "./globals.css";
export const metadata = {
  title: "Finfolk Aquatics | Live Fish & Aquarium Supplies",
  description:
    "Explore freshwater and marine aquarium fish, live plants and tank essentials at Finfolk Aquatics.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
