import { Component, Suspense, useEffect, useRef } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import Home from './Home';
import { GROUPS, TOOLS } from './tools/list';
import Icon from './ui/Icon';

class Boundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="tool-head">
        <h1>This page tore</h1>
        <p>Something went wrong on our side. Your files were never sent anywhere.</p>
        <button type="button" className="btn btn-main" onClick={() => window.location.reload()}>Reload the page</button>
      </div>
    );
  }
}

function Menu() {
  const ref = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => {
    ref.current.open = false;
  }, [pathname]);
  useEffect(() => {
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) ref.current.open = false;
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);
  return (
    <details className="menu" ref={ref}>
      <summary>All tools <Icon name="chevron" /></summary>
      <nav aria-label="Tools">
        <div className="menu-groups">
          {GROUPS.map((group) => (
            <div key={group}>
              <h2>{group}</h2>
              {TOOLS.filter((tool) => tool.group === group).map((tool) => <NavLink key={tool.path} to={tool.path}>{tool.name}</NavLink>)}
            </div>
          ))}
        </div>
      </nav>
    </details>
  );
}

function PageEffects() {
  const { pathname } = useLocation();
  useEffect(() => {
    const tool = TOOLS.find((t) => t.path === pathname);
    document.title = tool ? `${tool.name} | Suites` : 'Suites: image and PDF tools that work offline';
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <PageEffects />
      <header className="bar">
        <Link to="/" className="brand">
          <img src="/icon-192.png" alt="" width="36" height="36" />
          Suites
        </Link>
        <Menu />
      </header>
      <main id="main" tabIndex={-1}>
        <Boundary key={pathname}>
          <Suspense fallback={<p className="note">Opening…</p>}>
            <Routes>
              <Route path="/" element={<Home />} />
              {TOOLS.map(({ path, page: Page }) => <Route key={path} path={path} element={<Page />} />)}
              <Route
                path="*"
                element={(
                  <div className="tool-head">
                    <h1>No such page</h1>
                    <p><Link to="/">See all the tools</Link></p>
                  </div>
                )}
              />
            </Routes>
          </Suspense>
        </Boundary>
      </main>
      <footer>
        <p>Your files stay on this device. The site is blocked from sending data anywhere else.</p>
        <a href="https://github.com/HarshSalunkhe2005/Suites" rel="noreferrer">Source code</a>
      </footer>
    </>
  );
}
