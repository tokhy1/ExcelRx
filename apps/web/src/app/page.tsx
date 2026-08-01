import ComingSoonPage from "./coming-soon-page";
import HomePage from "./home-page";

const isLaunched = process.env.FEATURE_PUBLIC_LAUNCH === "true";

export default function Page() {
  return isLaunched ? <HomePage /> : <ComingSoonPage />;
}
