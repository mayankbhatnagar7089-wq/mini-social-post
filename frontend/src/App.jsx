import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Collapse,
  Container,
  CssBaseline,
  Dialog,
  Divider,
  IconButton,
  Paper,
  Stack,
  TextField,
  ThemeProvider,
  Typography,
  createTheme,
} from "@mui/material";
import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import CommentIcon from "@mui/icons-material/Comment";
import DeleteIcon from "@mui/icons-material/Delete";
import LogoutIcon from "@mui/icons-material/Logout";
import SendIcon from "@mui/icons-material/Send";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import CollectionsOutlinedIcon from "@mui/icons-material/CollectionsOutlined";
import LinkIcon from "@mui/icons-material/Link";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import AssignmentTurnedInOutlinedIcon from "@mui/icons-material/AssignmentTurnedInOutlined";
import CampaignIcon from "@mui/icons-material/Campaign";
import PublicOutlinedIcon from "@mui/icons-material/PublicOutlined";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import ChatOutlinedIcon from "@mui/icons-material/ChatOutlined";
import api from "./api/client";

const NAV_TABS = [
  { key: "home", label: "Home", icon: HomeOutlinedIcon },
  { key: "tasks", label: "Tasks", icon: AssignmentTurnedInOutlinedIcon },
  { key: "promote", label: "Promote", icon: CampaignIcon },
  { key: "social", label: "Social", icon: PublicOutlinedIcon },
  { key: "leaderboard", label: "Leader Board", icon: EmojiEventsOutlinedIcon },
  { key: "chat", label: "Chat", icon: ChatOutlinedIcon },
];

const AVATAR_COLORS = ["#4f46e5", "#ec4899", "#f59e0b", "#0d9488", "#2563eb"];

function buildTheme(mode) {
  const isDark = mode === "dark";
  return createTheme({
    palette: {
      mode,
      primary: { main: "#2563eb" },
      secondary: { main: "#7c3aed" },
      background: {
        default: isDark ? "#0b1120" : "#f3f5f9",
        paper: isDark ? "#111827" : "#ffffff",
      },
    },
    shape: { borderRadius: 16 },
    typography: {
      fontFamily: '"Inter", "Segoe UI", Roboto, sans-serif',
    },
  });
}

function resolveName(source, fallback = "Member") {
  if (!source) return fallback;
  const raw =
    typeof source === "string"
      ? source
      : source.username ||
        source.fullName ||
        source.name ||
        source.authorName ||
        (source.email ? source.email.split("@")[0] : "");
  const clean = String(raw || "").trim();
  return !clean || clean.toLowerCase() === "user" ? fallback : clean;
}

function toHandle(name) {
  const clean = String(name || "member")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return `@${clean || "member"}`;
}

function formatRelativeTime(value) {
  if (!value) return "just now";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "just now";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min${diffMin === 1 ? "" : "s"} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? "" : "s"} ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} day${diffDay === 1 ? "" : "s"} ago`;
}

function isValidImageUrl(url) {
  const trimmed = String(url || "").trim();
  return /^https?:\/\/.+/i.test(trimmed) || trimmed.startsWith("data:image/");
}

function extractAuthData(data, fallbackEmail) {
  const root = data?.data && typeof data.data === "object" ? data.data : data;
  const token = root?.token || root?.accessToken || data?.token || "";
  const user =
    root?.user ||
    (root?.email || root?._id || root?.id
      ? root
      : fallbackEmail
      ? { email: fallbackEmail }
      : null);
  return { token, user };
}

export default function App() {
  const [mode, setMode] = useState("light");
  const theme = useMemo(() => buildTheme(mode), [mode]);

  const [activeTab, setActiveTab] = useState("social");
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [brokenImages, setBrokenImages] = useState({});

  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState(0);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [text, setText] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [showImageField, setShowImageField] = useState(false);
  const [posting, setPosting] = useState(false);
  const fileInputRef = useRef(null);

  const [openComments, setOpenComments] = useState({});
  const [commentInput, setCommentInput] = useState({});
  const [commentBusy, setCommentBusy] = useState({});

  const currentUserId = useMemo(
    () => String(user?.id || user?._id || ""),
    [user]
  );
  const currentUserName = useMemo(() => resolveName(user, "Member"), [user]);
  const currentHandle = useMemo(() => toHandle(currentUserName), [currentUserName]);

  const pointsBalance = useMemo(() => {
    if (!user) return 0;
    const ownPosts = posts.filter(
      (p) => String(p.authorId || p.author?._id || "") === currentUserId
    ).length;
    return 420 + ownPosts * 10;
  }, [posts, currentUserId, user]);

  const loadPosts = async () => {
    setLoading(true);
    try {
      const res = await api.get("/posts");
      const list = Array.isArray(res.data)
        ? res.data
        : res.data?.posts || res.data?.data?.posts || [];
      setPosts(list);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load posts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
  }, []);

  useEffect(() => {
    if (!user) {
      setAuthTab(0);
      setAuthOpen(true);
    } else {
      setAuthOpen(false);
    }
  }, [user]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setAuthBusy(true);

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();

    try {
      const isSignup = authTab === 1;
      const payload = isSignup
        ? {
            fullName: cleanName,
            username: cleanName,
            email: cleanEmail,
            password,
          }
        : {
            email: cleanEmail,
            password,
          };

      const res = await api.post(
        isSignup ? "/auth/signup" : "/auth/login",
        payload
      );
      const { token, user: nextUser } = extractAuthData(res.data, cleanEmail);

      if (!token && !nextUser) {
        throw new Error("Login succeeded but no user or token was returned.");
      }

      if (token) localStorage.setItem("token", token);
      if (nextUser) {
        localStorage.setItem("user", JSON.stringify(nextUser));
        setUser(nextUser);
      }

      setAuthOpen(false);
      setFullName("");
      setEmail("");
      setPassword("");
      setNotice(`Signed in as ${resolveName(nextUser, "Member")}.`);
      await loadPosts();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Authentication failed."
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setFullName("");
    setEmail("");
    setPassword("");
    setError("");
    setNotice("Signed out.");
    setAuthTab(0);
    setAuthOpen(true);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageUrl(reader.result);
        setShowImageField(true);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!user) {
      setAuthTab(0);
      setAuthOpen(true);
      return;
    }
    setError("");
    setNotice("");
    const cleanText = text.trim();
    const cleanImage = imageUrl.trim();
    if (!cleanText && !cleanImage) {
      setError("Write something or attach an image to post.");
      return;
    }
    setPosting(true);
    try {
      const res = await api.post("/posts", {
        text: cleanText,
        imageUrl: cleanImage,
      });
      const created = res.data?.post || res.data;
      if (created && created._id) {
        setPosts((prev) => [created, ...prev]);
      } else {
        await loadPosts();
      }
      setText("");
      setImageUrl("");
      setShowImageField(false);
      setNotice("Post published to feed.");
    } catch (err) {
      setError(err.response?.data?.message || "Could not create post.");
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (postId) => {
    if (!user) {
      setAuthTab(0);
      setAuthOpen(true);
      return;
    }
    try {
      const res = await api.post(`/posts/${postId}/like`);
      const updated = res.data?.post || res.data;
      setPosts((prev) =>
        prev.map((p) => {
          if (p._id !== postId) return p;
          if (updated && Array.isArray(updated.likes)) {
            return { ...p, likes: updated.likes };
          }
          const currentLikes = Array.isArray(p.likes) ? p.likes.map(String) : [];
          const exists = currentLikes.includes(currentUserId);
          return {
            ...p,
            likes: exists
              ? currentLikes.filter((id) => id !== currentUserId)
              : [...currentLikes, currentUserId],
          };
        })
      );
    } catch (err) {
      setError(err.response?.data?.message || "Could not update like.");
    }
  };

  const handleDelete = async (postId) => {
    try {
      await api.delete(`/posts/${postId}`);
      setPosts((prev) => prev.filter((p) => p._id !== postId));
      setNotice("Post deleted.");
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete post.");
    }
  };

  const handleComment = async (e, postId) => {
    e.preventDefault();
    if (!user) {
      setAuthTab(0);
      setAuthOpen(true);
      return;
    }
    const content = (commentInput[postId] || "").trim();
    if (!content) return;
    setCommentBusy((prev) => ({ ...prev, [postId]: true }));
    try {
      const res = await api.post(`/posts/${postId}/comment`, { text: content });
      const updated = res.data?.post || res.data;
      setPosts((prev) =>
        prev.map((p) => {
          if (p._id !== postId) return p;
          if (updated && Array.isArray(updated.comments)) {
            return { ...p, comments: updated.comments };
          }
          return {
            ...p,
            comments: [
              ...(p.comments || []),
              {
                username: currentUserName,
                text: content,
                createdAt: new Date().toISOString(),
              },
            ],
          };
        })
      );
      setCommentInput((prev) => ({ ...prev, [postId]: "" }));
      setOpenComments((prev) => ({ ...prev, [postId]: true }));
    } catch (err) {
      setError(err.response?.data?.message || "Could not add comment.");
    } finally {
      setCommentBusy((prev) => ({ ...prev, [postId]: false }));
    }
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: "100vh", bgcolor: "background.default", pb: 11 }}>
        <Paper
          square
          elevation={0}
          sx={{
            position: "sticky",
            top: 0,
            zIndex: 20,
            borderBottom: "1px solid",
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          <Container maxWidth="sm" sx={{ py: 1.25 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Typography variant="h5" fontWeight={800} sx={{ letterSpacing: -0.4 }}>
                {NAV_TABS.find((t) => t.key === activeTab)?.label || "Social"}
              </Typography>

              <Stack direction="row" spacing={0.75} alignItems="center">
                <Chip
                  size="small"
                  label={`${pointsBalance} ★`}
                  sx={{
                    fontWeight: 800,
                    bgcolor: "#fef9c3",
                    color: "#ca8a04",
                    border: "1px solid #fde047",
                    height: 30,
                  }}
                />
                <Chip
                  size="small"
                  icon={<AccountBalanceWalletOutlinedIcon sx={{ fontSize: 16 }} />}
                  label="₹125.00"
                  sx={{
                    fontWeight: 800,
                    bgcolor: "#dcfce7",
                    color: "#15803d",
                    border: "1px solid #86efac",
                    height: 30,
                  }}
                />
                <IconButton
                  size="small"
                  onClick={() => setMode((m) => (m === "light" ? "dark" : "light"))}
                  sx={{
                    border: "1px solid",
                    borderColor: "divider",
                    width: 32,
                    height: 32,
                  }}
                >
                  {mode === "light" ? (
                    <DarkModeOutlinedIcon sx={{ fontSize: 17, color: "#2563eb" }} />
                  ) : (
                    <LightModeOutlinedIcon sx={{ fontSize: 17, color: "#facc15" }} />
                  )}
                </IconButton>
                <Avatar
                  onClick={() => (user ? handleLogout() : setAuthOpen(true))}
                  sx={{
                    width: 34,
                    height: 34,
                    fontSize: 14,
                    fontWeight: 800,
                    bgcolor: "#4f46e5",
                    border: "2.5px solid #22c55e",
                    cursor: "pointer",
                  }}
                >
                  {user ? currentUserName[0]?.toUpperCase() || "M" : "?"}
                </Avatar>
              </Stack>
            </Stack>
          </Container>
        </Paper>

        <Container maxWidth="sm" sx={{ pt: 1.75 }}>
          <Stack spacing={1.75}>
            {error && (
              <Alert severity="error" onClose={() => setError("")}>
                {error}
              </Alert>
            )}
            {notice && (
              <Alert severity="success" onClose={() => setNotice("")}>
                {notice}
              </Alert>
            )}

            {activeTab === "social" && (
              <>
                <Paper
                  elevation={0}
                  sx={{
                    px: 2,
                    py: 1.4,
                    borderRadius: 3.5,
                    bgcolor: "#f59e0b",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    gap: 1.25,
                  }}
                >
                  <CampaignOutlinedIcon />
                  <Typography variant="body2" fontWeight={700} sx={{ lineHeight: 1.35 }}>
                    Update: Share your Mini Social Post wins &amp; earn community likes!
                  </Typography>
                </Paper>

                <Paper
                  elevation={0}
                  sx={{
                    px: 2.25,
                    py: 2,
                    borderRadius: 4,
                    color: "#ffffff",
                    background: "linear-gradient(135deg, #6d28d9 0%, #8b5cf6 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1.5,
                  }}
                >
                  <Box>
                    <Typography variant="h6" fontWeight={800} sx={{ lineHeight: 1.2 }}>
                      Community Social Feed
                    </Typography>
                    <Typography variant="body2" sx={{ opacity: 0.92, mt: 0.4 }}>
                      {user ? `Posting as ${currentUserName}` : "Sign in to post"}
                    </Typography>
                    <Typography variant="caption" sx={{ opacity: 0.85 }}>
                      {user ? `(${currentHandle})` : "Login required"}
                    </Typography>
                  </Box>

                  {user ? (
                    <Button
                      variant="outlined"
                      startIcon={<LogoutIcon />}
                      onClick={handleLogout}
                      sx={{
                        color: "#ffffff",
                        borderColor: "rgba(255,255,255,0.45)",
                        bgcolor: "rgba(255,255,255,0.16)",
                        textTransform: "none",
                        fontWeight: 700,
                        borderRadius: 3,
                        px: 1.75,
                        py: 0.9,
                        flexShrink: 0,
                        "&:hover": {
                          bgcolor: "rgba(255,255,255,0.26)",
                          borderColor: "rgba(255,255,255,0.65)",
                        },
                      }}
                    >
                      Logout
                    </Button>
                  ) : (
                    <Button
                      variant="contained"
                      onClick={() => {
                        setAuthTab(0);
                        setAuthOpen(true);
                      }}
                      sx={{
                        bgcolor: "#ffffff",
                        color: "#6d28d9",
                        textTransform: "none",
                        fontWeight: 800,
                        borderRadius: 3,
                        px: 2,
                        "&:hover": { bgcolor: "#f3e8ff" },
                      }}
                    >
                      Login
                    </Button>
                  )}
                </Paper>

                <Paper
                  elevation={0}
                  sx={{
                    p: 2.25,
                    borderRadius: 4,
                    border: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Box component="form" onSubmit={handleCreatePost}>
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
                      <Avatar sx={{ bgcolor: "#4f46e5", fontWeight: 700 }}>
                        {currentUserName[0]?.toUpperCase() || "M"}
                      </Avatar>
                      <Box>
                        <Typography variant="subtitle1" fontWeight={800} sx={{ lineHeight: 1.2 }}>
                          {currentUserName}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Share text, an image, or both with the feed
                        </Typography>
                      </Box>
                    </Stack>

                    <TextField
                      multiline
                      minRows={3}
                      fullWidth
                      placeholder="What's on your mind? Share a task tip or achievement..."
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      sx={{ "& .MuiOutlinedInput-root": { borderRadius: 3 } }}
                    />

                    {showImageField && (
                      <TextField
                        size="small"
                        fullWidth
                        placeholder="Paste image URL (https://...)"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        sx={{ mt: 1.25, "& .MuiOutlinedInput-root": { borderRadius: 2.5 } }}
                      />
                    )}

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={handleFileUpload}
                    />

                    <Stack direction="row" spacing={1.25} sx={{ mt: 1.75 }}>
                      <Button
                        type="button"
                        variant="outlined"
                        startIcon={<CollectionsOutlinedIcon sx={{ color: "#16a34a" }} />}
                        onClick={() => fileInputRef.current?.click()}
                        sx={{
                          textTransform: "none",
                          fontWeight: 700,
                          color: "text.primary",
                          borderColor: "divider",
                          borderRadius: 3,
                          px: 1.75,
                        }}
                      >
                        Upload Image
                      </Button>
                      <Button
                        type="button"
                        variant="outlined"
                        startIcon={<LinkIcon sx={{ color: "#6d28d9" }} />}
                        onClick={() => setShowImageField((prev) => !prev)}
                        sx={{
                          textTransform: "none",
                          fontWeight: 700,
                          color: "text.primary",
                          borderColor: "divider",
                          borderRadius: 3,
                          px: 1.75,
                        }}
                      >
                        Image URL
                      </Button>
                    </Stack>

                    <Button
                      type="submit"
                      variant="contained"
                      startIcon={<SendIcon />}
                      disabled={posting}
                      sx={{
                        mt: 1.5,
                        textTransform: "none",
                        fontWeight: 700,
                        borderRadius: 3,
                        px: 2.75,
                        py: 1,
                        bgcolor: "#60a5fa",
                        "&:hover": { bgcolor: "#2563eb" },
                      }}
                    >
                      {posting ? "Posting..." : "Post"}
                    </Button>
                  </Box>
                </Paper>

                {loading ? (
                  <Paper elevation={0} sx={{ p: 3, textAlign: "center", borderRadius: 4 }}>
                    <Typography color="text.secondary">Loading feed...</Typography>
                  </Paper>
                ) : posts.length === 0 ? (
                  <Paper elevation={0} sx={{ p: 3, textAlign: "center", borderRadius: 4 }}>
                    <Typography color="text.secondary">No posts yet.</Typography>
                  </Paper>
                ) : (
                  posts.map((post, idx) => {
                    const postKey = post._id || post.id || `post-${idx}`;
                    const author = resolveName(
                      {
                        username: post.username,
                        fullName: post.author?.fullName,
                        name: post.author?.name,
                        email: post.email,
                      },
                      "Member"
                    );
                    const authorHandle = toHandle(author);
                    const authorId = String(
                      post.authorId || post.author?._id || post.author || ""
                    );
                    const likes = Array.isArray(post.likes) ? post.likes.map(String) : [];
                    const liked = currentUserId ? likes.includes(currentUserId) : false;
                    const comments = Array.isArray(post.comments) ? post.comments : [];
                    const isOwner = Boolean(
                      currentUserId && authorId && currentUserId === authorId
                    );
                    const showImage =
                      isValidImageUrl(post.imageUrl) && !brokenImages[postKey];
                    const avatarBg = AVATAR_COLORS[idx % AVATAR_COLORS.length];

                    return (
                      <Card
                        key={postKey}
                        elevation={0}
                        sx={{
                          borderRadius: 4,
                          border: "1px solid",
                          borderColor: "divider",
                          overflow: "hidden",
                        }}
                      >
                        <CardContent sx={{ p: 2.25 }}>
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            sx={{ mb: 1.5 }}
                          >
                            <Stack direction="row" spacing={1.5} alignItems="center">
                              <Avatar sx={{ bgcolor: avatarBg, fontWeight: 700 }}>
                                {author[0]?.toUpperCase() || "M"}
                              </Avatar>
                              <Box>
                                <Typography variant="subtitle1" fontWeight={800} sx={{ lineHeight: 1.2 }}>
                                  {author}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {authorHandle} • {formatRelativeTime(post.createdAt)}
                                </Typography>
                              </Box>
                            </Stack>
                            {isOwner && (
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleDelete(post._id)}
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            )}
                          </Stack>

                          {post.text && (
                            <Typography
                              variant="body1"
                              sx={{ whiteSpace: "pre-line", mb: showImage ? 1.75 : 1.5, lineHeight: 1.5 }}
                            >
                              {post.text}
                            </Typography>
                          )}

                          {showImage && (
                            <Box
                              component="img"
                              src={post.imageUrl}
                              alt={`Post by ${author}`}
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [postKey]: true }))
                              }
                              sx={{
                                width: "100%",
                                maxHeight: 360,
                                objectFit: "cover",
                                borderRadius: 3,
                                display: "block",
                                mb: 1.5,
                              }}
                            />
                          )}

                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            sx={{ py: 1 }}
                          >
                            <Typography
                              variant="body2"
                              fontWeight={600}
                              color="text.secondary"
                              sx={{
                                borderBottom: "1px dotted #94a3b8",
                                pb: 0.15,
                              }}
                            >
                              ❤️ {likes.length} {likes.length === 1 ? "like" : "likes"}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {comments.length}{" "}
                              {comments.length === 1 ? "comment" : "comments"}
                            </Typography>
                          </Stack>

                          <Divider sx={{ mb: 1.5 }} />

                          <Stack direction="row" spacing={1.25}>
                            <Button
                              fullWidth
                              variant="outlined"
                              startIcon={
                                liked ? (
                                  <FavoriteIcon sx={{ color: "#ef4444" }} />
                                ) : (
                                  <FavoriteBorderIcon />
                                )
                              }
                              onClick={() => handleLike(post._id)}
                              sx={{
                                textTransform: "none",
                                fontWeight: 700,
                                borderRadius: 3,
                                py: 1,
                                color: liked ? "#dc2626" : "text.primary",
                                borderColor: liked ? "#fecaca" : "divider",
                                bgcolor: liked ? "#fef2f2" : "transparent",
                              }}
                            >
                              {liked ? `Liked (${likes.length})` : `Like (${likes.length})`}
                            </Button>

                            <Button
                              fullWidth
                              variant="outlined"
                              startIcon={<CommentIcon />}
                              onClick={() =>
                                setOpenComments((prev) => ({
                                  ...prev,
                                  [postKey]: !prev[postKey],
                                }))
                              }
                              sx={{
                                textTransform: "none",
                                fontWeight: 700,
                                borderRadius: 3,
                                py: 1,
                                color: "text.primary",
                                borderColor: "divider",
                              }}
                            >
                              Comment ({comments.length})
                            </Button>
                          </Stack>
                        </CardContent>

                        <Collapse in={Boolean(openComments[postKey])} timeout="auto" unmountOnExit>
                          <Divider />
                          <Box
                            sx={{
                              p: 2,
                              bgcolor: mode === "dark" ? "#0f172a" : "#f8fafc",
                            }}
                          >
                            <Stack spacing={1} sx={{ mb: 1.5 }}>
                              {comments.length === 0 ? (
                                <Typography variant="body2" color="text.secondary">
                                  No comments yet.
                                </Typography>
                              ) : (
                                comments.map((c, cIdx) => (
                                  <Paper
                                    key={c._id || cIdx}
                                    variant="outlined"
                                    sx={{ p: 1.25, borderRadius: 2.5 }}
                                  >
                                    <Typography variant="caption" fontWeight={700}>
                                      {resolveName(
                                        {
                                          username: c.username,
                                          name: c.author?.name,
                                          email: c.email,
                                        },
                                        "Member"
                                      )}
                                    </Typography>
                                    <Typography variant="body2">{c.text}</Typography>
                                  </Paper>
                                ))
                              )}
                            </Stack>
                            <Box
                              component="form"
                              onSubmit={(e) => handleComment(e, post._id)}
                              sx={{ display: "flex", gap: 1 }}
                            >
                              <TextField
                                size="small"
                                fullWidth
                                placeholder="Write a comment..."
                                value={commentInput[postKey] || ""}
                                onChange={(e) =>
                                  setCommentInput((prev) => ({
                                    ...prev,
                                    [postKey]: e.target.value,
                                  }))
                                }
                              />
                              <Button
                                type="submit"
                                variant="contained"
                                size="small"
                                disabled={Boolean(commentBusy[postKey])}
                                sx={{ textTransform: "none", borderRadius: 2.5 }}
                              >
                                Reply
                              </Button>
                            </Box>
                          </Box>
                        </Collapse>
                      </Card>
                    );
                  })
                )}
              </>
            )}

            {activeTab !== "social" && (
              <Paper elevation={0} sx={{ p: 3, borderRadius: 4, textAlign: "center" }}>
                <Typography variant="h6" fontWeight={800} gutterBottom>
                  {NAV_TABS.find((t) => t.key === activeTab)?.label}
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => setActiveTab("social")}
                  sx={{ textTransform: "none", borderRadius: 3 }}
                >
                  Back to Social Feed
                </Button>
              </Paper>
            )}
          </Stack>
        </Container>

        <Paper
          square
          elevation={8}
          sx={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 30,
            bgcolor: "#1d8cf8",
            color: "#ffffff",
            borderTopLeftRadius: 18,
            borderTopRightRadius: 18,
          }}
        >
          <Container maxWidth="sm" disableGutters>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(6, 1fr)",
                py: 0.75,
                px: 0.5,
              }}
            >
              {NAV_TABS.map((tab) => {
                const IconComponent = tab.icon;
                const selected = activeTab === tab.key;
                return (
                  <Box
                    key={tab.key}
                    component="button"
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    style={{
                      background: selected ? "rgba(255,255,255,0.22)" : "transparent",
                      border: 0,
                      borderRadius: 14,
                      color: "#ffffff",
                      padding: "8px 4px",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 3,
                    }}
                  >
                    <IconComponent sx={{ fontSize: 22 }} />
                    <span
                      style={{
                        fontSize: 10.5,
                        lineHeight: 1.1,
                        fontWeight: selected ? 800 : 600,
                      }}
                    >
                      {tab.label}
                    </span>
                  </Box>
                );
              })}
            </Box>
          </Container>
        </Paper>

        <Dialog
          open={authOpen}
          onClose={() => {}}
          disableEscapeKeyDown
          fullWidth
          maxWidth="xs"
          PaperProps={{ sx: { borderRadius: 5, p: 1, m: 2 } }}
        >
          <CardContent sx={{ p: 2.5 }}>
            <Typography variant="h5" fontWeight={800} sx={{ letterSpacing: -0.3 }}>
              Mini Social Post
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4, mb: 2.25 }}>
              Sign in to post, like &amp; comment
            </Typography>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                p: 0.5,
                bgcolor: mode === "dark" ? "#1e293b" : "#f1f5f9",
                borderRadius: 3,
                mb: 2.5,
              }}
            >
              <Button
                type="button"
                onClick={() => {
                  setError("");
                  setAuthTab(0);
                }}
                sx={{
                  textTransform: "none",
                  fontWeight: 700,
                  borderRadius: 2.5,
                  bgcolor: authTab === 0 ? "background.paper" : "transparent",
                  color: authTab === 0 ? "#2563eb" : "text.secondary",
                  boxShadow: authTab === 0 ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
                }}
              >
                Login
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setError("");
                  setAuthTab(1);
                }}
                sx={{
                  textTransform: "none",
                  fontWeight: 700,
                  borderRadius: 2.5,
                  bgcolor: authTab === 1 ? "background.paper" : "transparent",
                  color: authTab === 1 ? "#2563eb" : "text.secondary",
                  boxShadow: authTab === 1 ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
                }}
              >
                Sign Up
              </Button>
            </Box>

            {error && (
              <Alert severity="error" sx={{ mb: 2, borderRadius: 2.5 }}>
                {error}
              </Alert>
            )}

            <Box component="form" onSubmit={handleAuth}>
              <Stack spacing={2}>
                {authTab === 1 && (
                  <Box>
                    <Typography variant="body2" fontWeight={700} sx={{ mb: 0.6 }}>
                      Full Name
                    </Typography>
                    <TextField
                      fullWidth
                      required
                      placeholder="Your name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      sx={{ "& .MuiOutlinedInput-root": { borderRadius: 3 } }}
                    />
                  </Box>
                )}

                <Box>
                  <Typography variant="body2" fontWeight={700} sx={{ mb: 0.6 }}>
                    Email
                  </Typography>
                  <TextField
                    fullWidth
                    required
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    sx={{ "& .MuiOutlinedInput-root": { borderRadius: 3 } }}
                  />
                </Box>

                <Box>
                  <Typography variant="body2" fontWeight={700} sx={{ mb: 0.6 }}>
                    Password
                  </Typography>
                  <TextField
                    fullWidth
                    required
                    type="password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    sx={{ "& .MuiOutlinedInput-root": { borderRadius: 3 } }}
                  />
                </Box>

                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  disabled={authBusy}
                  sx={{
                    mt: 0.5,
                    py: 1.35,
                    borderRadius: 3,
                    textTransform: "none",
                    fontWeight: 700,
                    fontSize: 15,
                    bgcolor: "#2563eb",
                  }}
                >
                  {authBusy
                    ? "Please wait..."
                    : authTab === 0
                    ? "Login to Feed"
                    : "Create Account"}
                </Button>
              </Stack>
            </Box>
          </CardContent>
        </Dialog>
      </Box>
    </ThemeProvider>
  );
}