import React, { useState } from 'react';
import { userService } from '../services/userService';
import { User } from '../types';
import { Card, Button, Input } from './UI';
import { LogIn, AlertCircle } from 'lucide-react';

interface LoginProps {
  onLogin: (user: User) => void;
}

export const Login = ({ onLogin }: LoginProps) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [error, setError] = useState('');

  const [showDebug, setShowDebug] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      if (isRegistering) {
        if (username.length < 3 || password.length < 6) {
          setError('Username (3+) and Password (6+) are too short');
          return;
        }
        const newUser = await userService.createUser(username, password);
        if (newUser) {
          onLogin(newUser);
        } else {
          setError('Registration failed. Please check the console for details.');
        }
      } else {
        const user = await userService.authenticate(username, password);
        if (user) {
          if (user.status === 'paused') {
            setError('Your account is paused due to payment failure. Please contact support.');
            return;
          }
          onLogin(user);
        } else {
          setError('Authentication failed. Please check your credentials.');
        }
      }
    } catch (err: any) {
      console.error('Login/Register error:', err);
      const errorMessage = err.message || String(err);
      if (errorMessage.includes('net::ERR_BLOCKED_BY_CLIENT') || errorMessage.includes('Failed to fetch')) {
        setError('CRITICAL: Connection to Google Services is blocked! This is usually caused by a network firewall, DNS filter (like Pi-hole), or browser "Strict" tracking protection. Please try a different network or disable all extensions.');
      } else if (err.code === 'auth/invalid-credential') {
        setError('Invalid credentials. If you haven\'t created an account yet, please click "Create Account" below. If you have, please check your password.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password is too weak. It must be at least 6 characters.');
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('CRITICAL: Email/Password authentication is not enabled in the Firebase Console. Please ask the developer to enable it.');
      } else if (err.code) {
        setError(`Firebase Error (${err.code}): ${err.message}`);
      } else {
        setError(`Error: ${errorMessage}`);
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#121212] relative">
      <Card className="w-full max-w-[400px] p-10 border-none bg-google-blue shadow-xl hover:shadow-2xl transition-all">
        <div className="text-center space-y-4 mb-8">
          <div className="w-20 h-20 mx-auto mb-6 bg-white rounded-2xl p-3 shadow-lg flex items-center justify-center">
            <img 
              src="https://i.imgur.com/J961Nv2.png" 
              alt="MacroMetric Logo" 
              className="w-full h-full object-contain" 
              referrerPolicy="no-referrer" 
            />
          </div>
          <h1 className="text-2xl font-medium text-white tracking-tight">
            {isRegistering ? 'Create Account' : 'MacroMetric'}
          </h1>
          <p className="text-white/80 text-sm">
            {isRegistering ? 'Join our community today' : 'Simple logs. Serious stats'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-1">
            <label className="text-xs font-medium text-white/90 ml-1">Username</label>
            <Input 
              type="text" 
              value={username} 
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              required
              className="bg-white border-none text-[#202124]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-white/90 ml-1">Password</label>
            <Input 
              type="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="bg-white border-none text-[#202124]"
            />
          </div>
          {error && (
            <div className="flex flex-col gap-2 text-white text-xs font-medium bg-white/20 p-3 rounded-md border border-white/30">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button 
                type="button"
                onClick={() => setShowDebug(!showDebug)}
                className="text-left underline opacity-70 hover:opacity-100 mt-1"
              >
                {showDebug ? 'Hide Debug Info' : 'Show Debug Info'}
              </button>
              {showDebug && (
                <div className="mt-2 p-2 bg-black/40 rounded font-mono text-[10px] break-all whitespace-pre-wrap">
                  User: {username}<br/>
                  Email: {username ? `${username.toLowerCase()}@macrometric.com` : 'N/A'}<br/>
                  UA: {navigator.userAgent}
                </div>
              )}
            </div>
          )}
          <div className="space-y-4">
            <Button type="submit" className="w-full py-2.5 bg-white text-[#174EA6] hover:bg-[#F1F3F4] border-none">
              {isRegistering ? 'Register' : 'Sign In'}
            </Button>
            
            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setIsRegistering(!isRegistering);
                  setError('');
                }}
                className="text-sm text-white hover:underline font-medium opacity-90"
              >
                {isRegistering ? 'Already have an account? Sign in' : 'Create an account'}
              </button>
            </div>
          </div>
        </form>
      </Card>
    </div>
  );
};
