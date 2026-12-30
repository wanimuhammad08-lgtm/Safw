import {lazy,Suspense} from "react";
import {Navigate,useSearchParams} from "react-router-dom";
import {useAuth} from "../context/AuthContext";
import "../components/quran/practice.css";
import "../components/quran/learn.css";
const Follow=lazy(()=>import("../components/quran/FollowReader.jsx"));

export default function QuranListening(){
  const [params]=useSearchParams();
  const owner=useAuth()?.user?.id;
  if(params.get("tab")==="find")return <Navigate replace to="/quran"/>;
  return <Suspense fallback={<p role="status">Opening the Mushaf…</p>}>
    <Follow reference={params.get("ref")} key={(owner||"guest")+params.toString()}/>
  </Suspense>;
}
