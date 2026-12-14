import { useEffect, useState } from "react";
import About from "./pages/About";
import Examples from "./pages/Examples";
import Home from "./pages/Home";
import Lab from "./pages/Lab";
import Playground from "./pages/Playground";

const PAGES: Record<string, () => React.ReactElement> = {
  "": Home,
  examples: Examples,
  playground: Playground,
  about: About,
  lab: Lab,
};

function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return hash;
}

export default function App() {
  const hash = useHash();
  const route = hash.replace(/^#\/?/, "").split("?")[0];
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
          <a href="#/about" className={route === "about" ? "active" : ""}>
            About
          </a>
          <a href="https://github.com/bling05/Turing-Complete-Chess" target="_blank" rel="noreferrer">
            ★ GitHub
          </a>
        </nav>
      </header>
      <main className={route === "lab" ? "wide" : route === "playground" ? "full" : ""}>
        <Page key={hash} />
      </main>
      <footer>
        made by <a href="https://github.com/bling05">Branton Ling</a>
      </footer>
    </>
  );
}
