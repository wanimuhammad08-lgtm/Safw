import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

import { syncBookmarks } from "../lib/syncBookmarks";

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    // Supabase sends INITIAL_SESSION followed by sign-in and sign-out events.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const owner = user?.id;
  useEffect(() => {
    if (!owner) return;
    syncBookmarks(owner);
    let live=true,disconnect,disconnectStudy;
    // A save can still be in flight after the reader changes routes.
    // Keep the owner's connection alive until the session ends.
    import("../components/quran/useStudy").then(({connectStudy})=>{
      if(live) disconnectStudy=connectStudy(owner,true);
    }).catch(()=>{ /* The study route can still reconnect on its own. */ });
    import("../components/quran/readingSync").then(({connectActivity})=>{
      if(live) disconnect=connectActivity(owner);
    }).catch(()=>{ /* The activity panel will offer a fresh load. */ });
    return ()=>{live=false;disconnect?.();disconnectStudy?.();};
  }, [owner]);

  const signIn = async (email, password) => {
    try {
      const result = await supabase.auth.signInWithPassword({ email, password });
      return result;
    } catch (err) {
      return { data: null, error: { message: "Network error. Please check your connection.", status: 0 } };
    }
  };

  const signUp = async (email, password) => {
    try {
      const result = await supabase.auth.signUp({ email: email.trim(), password });
      return result;
    } catch (err) {
      return { data: null, error: { message: "Network error. Please check your connection.", status: 0 } };
    }
  };

  const value = {
    session,
    user,
    loading,
    signOut: async () => {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) return error;
      setSession(null);
      setUser(null);
    },
    signIn,
    signUp,
  };

  return (
    <AuthContext.Provider key={owner || "guest"} value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
