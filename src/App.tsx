import { useEffect, useState } from "react";
import Examples from "./pages/Examples";
import Home from "./pages/Home";
import Lab from "./pages/Lab";
import Playground from "./pages/Playground";

const PAGES: Record<string, () => React.ReactElement> = {
  "": Home,
  examples: Examples,
  playground: Playground,
  lab: Lab,
};

function useRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, "").split("?")[0];
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

export default function App() {
  const route = useRoute();
  const Page = PAGES[route] ?? Home;

  return (
    <>
      <header>
        <a href="#/" className="brand">
          Turing Complete Chess
        </a>
        <nav>
          <a href="#/examples" className={route === "examples" ? "active" : ""}>
            Examples
          </a>
          <a href="#/playground" className={route === "playground" ? "active" : ""}>
            Playground
          </a>
        </nav>
      </header>
      <main className={route === "lab" ? "wide" : ""}>
        <Page />
      </main>
      <footer>
        made by <a href="https://github.com/bling05">Branton Ling</a>
      </footer>
    </>
  );
}
