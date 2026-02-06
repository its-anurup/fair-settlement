import React, { useState, useEffect } from 'react';
import { DollarSign, Users, Calculator, Scale, TrendingUp, UserCheck } from 'lucide-react';

// --- STORAGE BRIDGE ---
if (!window.storage) {
  window.storage = {
    get: async (key) => {
      const val = localStorage.getItem(key);
      return val ? { value: val } : null;
    },
    set: async (key, value) => {
      localStorage.setItem(key, value);
      window.dispatchEvent(new Event('storage')); // Notify other tabs
    }
  };
}

const App = () => {
  // ---------------------------------------------------------------------------
  // STATE VARIABLES
  // ---------------------------------------------------------------------------
  const [mode, setMode] = useState('home');
  const [sessionCode, setSessionCode] = useState('');
  const [role, setRole] = useState('');
  const [currentLevel, setCurrentLevel] = useState(1);
  const [sessionData, setSessionData] = useState(null);
  const [myAmount, setMyAmount] = useState('');
  const [myExplanation, setMyExplanation] = useState('');
  const [category, setCategory] = useState('');
  const [iterationRound, setIterationRound] = useState(1);

  const generateCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return Array.from({length: 6}, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  };

  const getMarketRates = (cat) => {
    const rates = {
      meal: { range: '$15-30 per person', typical: '$20-25' },
      babysitting: { range: '$15-25 per hour', typical: '$18-20' },
      cleaning: { range: '$25-50 per hour', typical: '$30-40' },
      ride: { range: '$0.50-1.00 per mile', typical: '$0.65 per mile' },
      groceries: { range: 'Receipt total ÷ people', typical: 'Split evenly' },
      service: { range: '$20-100 per hour', typical: 'Based on skill level' },
      borrowed_item: { range: 'Replacement cost ÷ 10', typical: '5-10% of value' },
      other: { range: 'Varies', typical: 'Discuss openly' }
    };
    return rates[cat] || rates.other;
  };

  const createSettlement = async () => {
    const code = generateCode();
    const newSession = {
      code,
      createdAt: Date.now(),
      level: 1,
      round: 1,
      friendA: { amount: null, explanation: '', submitted: false },
      friendB: { amount: null, explanation: '', submitted: false },
      category: '',
      result: null
    };
    await window.storage.set(`settlement:${code}`, JSON.stringify(newSession));
    setSessionCode(code);
    setRole('friendA');
    setSessionData(newSession);
    setMode('input');
  };

  const joinSettlement = async () => {
    const result = await window.storage.get(`settlement:${sessionCode.toUpperCase()}`);
    if (result) {
      const data = JSON.parse(result.value);
      setSessionData(data);
      setRole('friendB');
      setCurrentLevel(data.level);
      setIterationRound(data.round);
      setMode('input');
    } else {
      alert('Not found');
    }
  };

  const submitAmount = async () => {
    const updatedData = { ...sessionData };
    updatedData[role] = { ...updatedData[role], amount: parseFloat(myAmount), explanation: myExplanation, submitted: true };
    if (updatedData.friendA.submitted && updatedData.friendB.submitted) {
      const diff = Math.abs(updatedData.friendA.amount - updatedData.friendB.amount);
      const avg = (updatedData.friendA.amount + updatedData.friendB.amount) / 2;
      if ((diff / avg) * 100 < 30) {
        updatedData.result = avg;
      } else {
        updatedData.level = 2;
        updatedData.difference = diff;
      }
    }
    await window.storage.set(`settlement:${sessionCode}`, JSON.stringify(updatedData));
    setSessionData(updatedData);
    setMode('waiting');
    startPolling();
  };

  const reviseAmount = async () => {
    const updatedData = { ...sessionData };
    updatedData[role].amount = parseFloat(myAmount);
    updatedData[role].submitted = true;
    if (updatedData.friendA.submitted && updatedData.friendB.submitted) {
      const diff = Math.abs(updatedData.friendA.amount - updatedData.friendB.amount);
      if (diff <= 50 || iterationRound >= 3) {
        updatedData.result = (updatedData.friendA.amount + updatedData.friendB.amount) / 2;
        if (diff > 50) { updatedData.level = 4; updatedData.result = null; }
      } else {
        updatedData.round = iterationRound + 1;
        updatedData.friendA.submitted = false;
        updatedData.friendB.submitted = false;
      }
    }
    await window.storage.set(`settlement:${sessionCode}`, JSON.stringify(updatedData));
    setSessionData(updatedData);
    setMode('waiting');
    startPolling();
  };

  const submitWithEvidence = async () => {
    const updatedData = { ...sessionData };
    updatedData[role] = { ...updatedData[role], amount: parseFloat(myAmount), explanation: myExplanation, submitted: true };
    if (updatedData.friendA.submitted && updatedData.friendB.submitted) updatedData.level = 4;
    await window.storage.set(`settlement:${sessionCode}`, JSON.stringify(updatedData));
    setSessionData(updatedData);
    setMode('waiting');
    startPolling();
  };

  const agreeOnAmount = async (amount) => {
    const updatedData = { ...sessionData };
    updatedData.result = amount;
    await window.storage.set(`settlement:${sessionCode}`, JSON.stringify(updatedData));
    setSessionData(updatedData);
  };

  const startPolling = () => {
    const interval = setInterval(async () => {
      const result = await window.storage.get(`settlement:${sessionCode}`);
      if (result) {
        const data = JSON.parse(result.value);
        setSessionData(data);
        setCurrentLevel(data.level);
        setIterationRound(data.round || 1);
        if (data.result !== null || data.level > sessionData.level) {
          clearInterval(interval);
          setMode('result');
        }
      }
    }, 2000);
  };

  if (mode === 'home') return (
    <div className="min-h-screen bg-slate-900 text-white p-4 flex flex-col items-center pt-20">
      <Scale className="w-16 h-16 text-green-400 mb-4" />
      <h1 className="text-3xl font-bold mb-8">Fair Settlement</h1>
      <button onClick={createSettlement} className="w-full max-w-xs bg-green-600 p-4 rounded-xl font-bold mb-4">Create New Session</button>
      <input 
        className="w-full max-w-xs bg-slate-800 p-4 rounded-xl text-center mb-2" 
        placeholder="Enter Code" 
        value={sessionCode} 
        onChange={e => setSessionCode(e.target.value)}
      />
      <button onClick={joinSettlement} className="w-full max-w-xs bg-blue-600 p-4 rounded-xl font-bold">Join Session</button>
    </div>
  );

  if (mode === 'input' || mode === 'waiting') return (
    <div className="min-h-screen bg-slate-900 text-white p-4 flex flex-col items-center pt-10">
      <div className="bg-slate-800 p-6 rounded-2xl w-full max-w-md border border-slate-700">
        <h2 className="text-xl font-bold mb-4">Level {currentLevel}</h2>
        <input 
          type="number" 
          className="w-full bg-slate-700 p-4 rounded-xl mb-4" 
          placeholder="Amount" 
          value={myAmount} 
          onChange={e => setMyAmount(e.target.value)} 
        />
        <button 
          onClick={currentLevel === 1 ? submitAmount : reviseAmount} 
          className="w-full bg-green-600 p-4 rounded-xl font-bold"
        >
          {mode === 'waiting' ? 'Waiting...' : 'Submit'}
        </button>
      </div>
    </div>
  );

  if (mode === 'result') return (
    <div className="min-h-screen bg-slate-900 text-white p-4 flex flex-col items-center pt-20">
       <div className="bg-green-600 p-10 rounded-3xl text-center">
          <h1 className="text-2xl mb-2">Final Settlement</h1>
          <div className="text-6xl font-black">${sessionData.result?.toFixed(2)}</div>
       </div>
    </div>
  );

  return null;
};

export default App;
