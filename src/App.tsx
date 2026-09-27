import { useQuery } from "@tanstack/react-query";
import { getHealth } from "./api/client";

export function App() {
  const health = useQuery({
    queryKey: ["health"],
    queryFn: getHealth,
    retry: false
  });

  let message = "Checking API...";
  if (health.isError) {
    message = "API unavailable";
  } else if (health.data) {
    message = "API status: " + health.data.status;
  }

  return (
    <main className="page">
      <section className="card" aria-labelledby="app-title">
        <p className="eyebrow">Greenhill Schools</p>
        <h1 id="app-title">Incident &amp; Service Management</h1>
        <p className="intro">
          The frontend foundation is ready for the ISMP portal.
        </p>
        <p className="health" role="status">
          {message}
        </p>
      </section>
    </main>
  );
}