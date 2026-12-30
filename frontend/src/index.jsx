import React from "react";
import ReactDOM from "react-dom/client";
import "@/index.css";
import "./safw.css";
import "./library.css";
import "./tools-and-home.css";
import App from "@/App";

// An older open tab can point at a retired route chunk after a deployment.
// Let the reader retry deliberately, even when the connection stays offline.
class PageRecovery extends React.Component {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    if(!this.state.failed)return this.props.children;
    return <main className="mx-auto max-w-md px-6 py-20 text-center text-[#074940]" role="alert">
      <h1 className="text-2xl font-bold">Safw couldn’t open this page</h1>
      <p className="my-5">Check your connection and reload to get the latest version.</p>
      <button className="rounded-full bg-[#074940] px-5 py-3 text-white" onClick={()=>window.location.reload()}>Reload page</button>
      <a className="block mt-6 underline" href="/offline/index.html">Open downloaded surahs</a>
    </main>;
  }
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <PageRecovery><App /></PageRecovery>
  </React.StrictMode>,
);
