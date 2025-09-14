import React, { useState, useEffect } from "react";
import "./App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import axios from "axios";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Textarea } from "./components/ui/textarea";
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from "./components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Badge } from "./components/ui/badge";
import { Slider } from "./components/ui/slider";
import { Switch } from "./components/ui/switch";
import { Separator } from "./components/ui/separator";
import { toast } from "sonner";
import { Toaster } from "./components/ui/sonner";
import { 
  Play, 
  Download, 
  Save, 
  Trash2, 
  Volume2, 
  Settings, 
  User, 
  LogOut,
  Mic,
  Heart,
  Music,
  AudioWaveform
} from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Auth Context
const AuthContext = React.createContext();

const useAuth = () => {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUser();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchUser = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`);
      setUser(response.data);
    } catch (error) {
      console.error('Failed to fetch user:', error);
      logout();
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      const response = await axios.post(`${API}/auth/login`, { email, password });
      const { access_token } = response.data;
      localStorage.setItem('token', access_token);
      setToken(access_token);
      axios.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
      toast.success('Welcome back!');
      return true;
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Login failed');
      return false;
    }
  };

  const register = async (email, username, password) => {
    try {
      await axios.post(`${API}/auth/register`, { email, username, password });
      toast.success('Account created! Please log in.');
      return true;
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Registration failed');
      return false;
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    delete axios.defaults.headers.common['Authorization'];
    toast.success('Logged out successfully');
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

// Auth Components
const AuthPage = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, register } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    if (isLogin) {
      await login(email, password);
    } else {
      const success = await register(email, username, password);
      if (success) {
        setIsLogin(true);
        setPassword('');
      }
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-red-950 to-black flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="w-16 h-16 bg-gradient-to-r from-red-500 to-red-700 rounded-full flex items-center justify-center">
              <Volume2 className="h-8 w-8 text-white" />
            </div>
          </div>
          <h1 className="text-4xl font-bold text-white mb-2">EchoTales</h1>
          <p className="text-red-200">Transform your words into voice</p>
        </div>

        <Card className="bg-white/10 backdrop-blur-lg border-red-500/20">
          <CardHeader>
            <CardTitle className="text-white text-center">
              {isLogin ? 'Welcome Back' : 'Join EchoTales'}
            </CardTitle>
            <CardDescription className="text-red-200 text-center">
              {isLogin ? 'Sign in to your account' : 'Create your new account'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="bg-black/20 border-red-500/30 text-white placeholder:text-red-200"
                />
              </div>
              {!isLogin && (
                <div>
                  <Input
                    type="text"
                    placeholder="Username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="bg-black/20 border-red-500/30 text-white placeholder:text-red-200"
                  />
                </div>
              )}
              <div>
                <Input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="bg-black/20 border-red-500/30 text-white placeholder:text-red-200"
                />
              </div>
              <Button 
                type="submit" 
                className="w-full bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white border-0"
                disabled={loading}
              >
                {loading ? 'Please wait...' : (isLogin ? 'Sign In' : 'Create Account')}
              </Button>
            </form>
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setIsLogin(!isLogin)}
                className="text-red-300 hover:text-red-100 text-sm"
              >
                {isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

// Main App Components
const Header = () => {
  const { user, logout } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);

  return (
    <header className="bg-black/90 backdrop-blur-lg border-b border-red-500/20 sticky top-0 z-50">
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-gradient-to-r from-red-500 to-red-700 rounded-full flex items-center justify-center">
            <Volume2 className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">EchoTales</h1>
        </div>
        <div className="relative">
          <Button
            variant="ghost"
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="text-white hover:bg-red-500/10"
          >
            <User className="h-4 w-4 mr-2" />
            {user?.username}
          </Button>
          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-48 bg-black/90 backdrop-blur-lg border border-red-500/20 rounded-lg shadow-lg">
              <div className="p-2">
                <div className="px-3 py-2 text-sm text-red-200">
                  {user?.email}
                </div>
                <Separator className="bg-red-500/20 my-1" />
                <Button
                  variant="ghost"
                  onClick={logout}
                  className="w-full justify-start text-red-300 hover:text-white hover:bg-red-500/10"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Logout
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

const TTSPlayground = () => {
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState('');
  const [text, setText] = useState('Welcome to EchoTales! Transform your words into beautiful speech with our advanced AI voices.');
  const [loading, setLoading] = useState(false);
  const [currentAudio, setCurrentAudio] = useState(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [savedTTS, setSavedTTS] = useState([]);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');
  const [currentTTSId, setCurrentTTSId] = useState('');
  
  // Voice settings
  const [stability, setStability] = useState([0.5]);
  const [similarityBoost, setSimilarityBoost] = useState([0.5]);
  const [style, setStyle] = useState([0.0]);
  const [useSpeakerBoost, setUseSpeakerBoost] = useState(true);

  useEffect(() => {
    fetchVoices();
    fetchSavedTTS();
  }, []);

  const fetchVoices = async () => {
    try {
      const response = await axios.get(`${API}/voices`);
      setVoices(response.data);
      if (response.data.length > 0) {
        setSelectedVoice(response.data[0].id);
      }
    } catch (error) {
      toast.error('Failed to load voices');
    }
  };

  const fetchSavedTTS = async () => {
    try {
      const response = await axios.get(`${API}/tts/saved`);
      setSavedTTS(response.data);
    } catch (error) {
      console.error('Failed to fetch saved TTS:', error);
    }
  };

  const generateTTS = async () => {
    if (!text.trim() || !selectedVoice) {
      toast.error('Please enter text and select a voice');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API}/tts`, {
        text: text.trim(),
        voice_id: selectedVoice,
        stability: stability[0],
        similarity_boost: similarityBoost[0],
        style: style[0],
        use_speaker_boost: useSpeakerBoost
      });

      const { audio_url, id } = response.data;
      setAudioUrl(audio_url);
      setCurrentTTSId(id);
      
      if (currentAudio) {
        currentAudio.pause();
      }
      
      const audio = new Audio(audio_url);
      setCurrentAudio(audio);
      
      audio.onended = () => setIsPlaying(false);
      audio.onplay = () => setIsPlaying(true);
      audio.onpause = () => setIsPlaying(false);
      
      toast.success('Audio generated successfully!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to generate audio');
    } finally {
      setLoading(false);
    }
  };

  const playAudio = () => {
    if (currentAudio) {
      if (isPlaying) {
        currentAudio.pause();
      } else {
        currentAudio.play();
      }
    }
  };

  const downloadAudio = () => {
    if (audioUrl) {
      const link = document.createElement('a');
      link.href = audioUrl;
      link.download = 'echrotales-audio.mp3';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('Audio downloaded!');
    }
  };

  const saveTTS = async () => {
    if (!saveTitle.trim() || !currentTTSId) {
      toast.error('Please enter a title');
      return;
    }

    try {
      await axios.post(`${API}/tts/save`, {
        title: saveTitle.trim(),
        tts_id: currentTTSId
      });
      
      toast.success('TTS saved successfully!');
      setShowSaveDialog(false);
      setSaveTitle('');
      fetchSavedTTS();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save TTS');
    }
  };

  const deleteSavedTTS = async (id) => {
    try {
      await axios.delete(`${API}/tts/saved/${id}`);
      toast.success('TTS deleted successfully!');
      fetchSavedTTS();
    } catch (error) {
      toast.error('Failed to delete TTS');
    }
  };

  const playSavedTTS = (audio_url) => {
    if (currentAudio) {
      currentAudio.pause();
    }
    
    const audio = new Audio(audio_url);
    setCurrentAudio(audio);
    audio.play();
    
    audio.onended = () => setIsPlaying(false);
    audio.onplay = () => setIsPlaying(true);
    audio.onpause = () => setIsPlaying(false);
  };

  const selectedVoiceName = voices.find(v => v.id === selectedVoice)?.name || '';

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-red-950/20 to-black">
      <Header />
      
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-white mb-2">Voice Playground</h2>
            <p className="text-red-200">Create amazing speech from your text</p>
          </div>

          <Tabs defaultValue="create" className="space-y-6">
            <TabsList className="grid w-full grid-cols-2 bg-black/20 border border-red-500/20">
              <TabsTrigger value="create" className="text-white data-[state=active]:bg-red-600">
                <Mic className="h-4 w-4 mr-2" />
                Create
              </TabsTrigger>
              <TabsTrigger value="saved" className="text-white data-[state=active]:bg-red-600">
                <Heart className="h-4 w-4 mr-2" />
                Saved ({savedTTS.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="create" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Controls */}
                <div className="lg:col-span-2 space-y-6">
                  <Card className="bg-white/5 backdrop-blur-lg border-red-500/20">
                    <CardHeader>
                      <CardTitle className="text-white flex items-center">
                        <Volume2 className="h-5 w-5 mr-2 text-red-400" />
                        Text to Speech
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div>
                        <label className="text-sm font-medium text-red-200 block mb-2">
                          Select Voice
                        </label>
                        <Select value={selectedVoice} onValueChange={setSelectedVoice}>
                          <SelectTrigger className="bg-black/20 border-red-500/30 text-white">
                            <SelectValue placeholder="Choose a voice" />
                          </SelectTrigger>
                          <SelectContent className="bg-black/90 border-red-500/30">
                            {voices.map((voice) => (
                              <SelectItem 
                                key={voice.id} 
                                value={voice.id}
                                className="text-white hover:bg-red-500/10"
                              >
                                <div className="flex items-center justify-between w-full">
                                  <span>{voice.name}</span>
                                  <Badge variant="secondary" className="ml-2 text-xs bg-red-500/20 text-red-200">
                                    {voice.description}
                                  </Badge>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium text-red-200 block mb-2">
                          Your Text
                        </label>
                        <Textarea
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                          placeholder="Enter the text you want to convert to speech..."
                          className="min-h-32 bg-black/20 border-red-500/30 text-white placeholder:text-red-300"
                        />
                      </div>
                      
                      <div className="flex flex-wrap gap-3">
                        <Button
                          onClick={generateTTS}
                          disabled={loading || !text.trim() || !selectedVoice}
                          className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white"
                        >
                          {loading ? 'Generating...' : 'Generate Speech'}
                          <AudioWaveform className="h-4 w-4 ml-2" />
                        </Button>
                        
                        {audioUrl && (
                          <>
                            <Button
                              onClick={playAudio}
                              variant="outline"
                              className="border-red-500/50 text-red-300 hover:bg-red-500/10"
                            >
                              <Play className="h-4 w-4 mr-2" />
                              {isPlaying ? 'Pause' : 'Play'}
                            </Button>
                            
                            <Button
                              onClick={downloadAudio}
                              variant="outline"
                              className="border-red-500/50 text-red-300 hover:bg-red-500/10"
                            >
                              <Download className="h-4 w-4 mr-2" />
                              Download
                            </Button>
                            
                            <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
                              <DialogTrigger asChild>
                                <Button
                                  variant="outline"
                                  className="border-red-500/50 text-red-300 hover:bg-red-500/10"
                                >
                                  <Save className="h-4 w-4 mr-2" />
                                  Save
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="bg-black/90 border-red-500/30 text-white">
                                <DialogHeader>
                                  <DialogTitle>Save TTS</DialogTitle>
                                  <DialogDescription className="text-red-200">
                                    Give your audio a memorable title
                                  </DialogDescription>
                                </DialogHeader>
                                <div className="space-y-4">
                                  <Input
                                    value={saveTitle}
                                    onChange={(e) => setSaveTitle(e.target.value)}
                                    placeholder="Enter title..."
                                    className="bg-black/20 border-red-500/30 text-white"
                                  />
                                  <div className="flex justify-end space-x-2">
                                    <Button
                                      variant="outline"
                                      onClick={() => setShowSaveDialog(false)}
                                      className="border-red-500/50 text-red-300"
                                    >
                                      Cancel
                                    </Button>
                                    <Button
                                      onClick={saveTTS}
                                      className="bg-red-600 hover:bg-red-700"
                                    >
                                      Save
                                    </Button>
                                  </div>
                                </div>
                              </DialogContent>
                            </Dialog>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Voice Settings */}
                <div className="space-y-6">
                  <Card className="bg-white/5 backdrop-blur-lg border-red-500/20">
                    <CardHeader>
                      <CardTitle className="text-white flex items-center">
                        <Settings className="h-5 w-5 mr-2 text-red-400" />
                        Voice Settings
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div>
                        <label className="text-sm font-medium text-red-200 block mb-2">
                          Stability: {stability[0].toFixed(2)}
                        </label>
                        <Slider
                          value={stability}
                          onValueChange={setStability}
                          max={1}
                          min={0}
                          step={0.01}
                          className="w-full"
                        />
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium text-red-200 block mb-2">
                          Similarity: {similarityBoost[0].toFixed(2)}
                        </label>
                        <Slider
                          value={similarityBoost}
                          onValueChange={setSimilarityBoost}
                          max={1}
                          min={0}
                          step={0.01}
                          className="w-full"
                        />
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium text-red-200 block mb-2">
                          Style: {style[0].toFixed(2)}
                        </label>
                        <Slider
                          value={style}
                          onValueChange={setStyle}
                          max={1}
                          min={0}
                          step={0.01}
                          className="w-full"
                        />
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-red-200">
                          Speaker Boost
                        </label>
                        <Switch
                          checked={useSpeakerBoost}
                          onCheckedChange={setUseSpeakerBoost}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="saved">
              <Card className="bg-white/5 backdrop-blur-lg border-red-500/20">
                <CardHeader>
                  <CardTitle className="text-white">Your Saved Audio</CardTitle>
                  <CardDescription className="text-red-200">
                    Access your previously generated speech files
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {savedTTS.length === 0 ? (
                    <div className="text-center py-8">
                      <Music className="h-12 w-12 text-red-400/50 mx-auto mb-4" />
                      <p className="text-red-300">No saved audio yet</p>
                      <p className="text-red-400/70 text-sm">Generate some speech and save it to see it here</p>
                    </div>
                  ) : (
                    <div className="grid gap-4">
                      {savedTTS.map((item) => (
                        <div
                          key={item.id}
                          className="bg-black/20 rounded-lg p-4 border border-red-500/20"
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h4 className="text-white font-medium mb-1">{item.title}</h4>
                              <p className="text-red-300 text-sm mb-2 line-clamp-2">{item.text}</p>
                              <div className="flex items-center space-x-2 text-xs text-red-400">
                                <Badge variant="secondary" className="bg-red-500/20 text-red-200">
                                  {item.voice_name}
                                </Badge>
                                <span>•</span>
                                <span>{new Date(item.created_at).toLocaleDateString()}</span>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2 ml-4">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => playSavedTTS(item.audio_url)}
                                className="text-red-300 hover:bg-red-500/10"
                              >
                                <Play className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  const link = document.createElement('a');
                                  link.href = item.audio_url;
                                  link.download = `${item.title}.mp3`;
                                  link.click();
                                }}
                                className="text-red-300 hover:bg-red-500/10"
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => deleteSavedTTS(item.id)}
                                className="text-red-400 hover:bg-red-500/10 hover:text-red-300"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

const App = () => {
  return (
    <AuthProvider>
      <div className="App">
        <AuthFlow />
        <Toaster />
      </div>
    </AuthProvider>
  );
};

const AuthFlow = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-black via-red-950 to-black flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-r from-red-500 to-red-700 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
            <Volume2 className="h-8 w-8 text-white" />
          </div>
          <p className="text-white">Loading EchoTales...</p>
        </div>
      </div>
    );
  }

  return user ? <TTSPlayground /> : <AuthPage />;
};

export default App;