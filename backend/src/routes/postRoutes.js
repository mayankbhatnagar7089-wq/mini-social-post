const express = require("express");
const Post = require("../models/Post");
const auth = require("../middleware/auth");

const router = express.Router();

function resolveDisplayName(source, fallback = "Member") {
  if (!source) return fallback;
  const candidate =
    source.username ||
    source.fullName ||
    source.name ||
    source.authorName ||
    (source.email ? source.email.split("@")[0] : "");
  const cleaned = String(candidate || "").trim();
  if (!cleaned || cleaned.toLowerCase() === "user") {
    return fallback;
  }
  return cleaned;
}

function normalizePost(doc) {
  const post = doc.toObject ? doc.toObject() : { ...doc };
  const authorName = resolveDisplayName(
    {
      username: post.username,
      fullName: post.author?.fullName,
      name: post.author?.name,
      authorName: post.authorName,
      email: post.email,
    },
    "Member"
  );

  const comments = Array.isArray(post.comments)
    ? post.comments.map((c) => {
        const comment = c.toObject ? c.toObject() : { ...c };
        return {
          ...comment,
          username: resolveDisplayName(
            {
              username: comment.username,
              fullName: comment.author?.fullName,
              name: comment.author?.name,
              email: comment.email,
            },
            "Member"
          ),
        };
      })
    : [];

  return {
    ...post,
    username: authorName,
    author: {
      _id: post.authorId || post.author?._id || null,
      name: authorName,
      username: authorName,
    },
    comments,
  };
}

// Get all posts
router.get("/", async (req, res) => {
  try {
    const posts = await Post.find().sort({ createdAt: -1 });
    return res.json(posts.map(normalizePost));
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch posts", error: err.message });
  }
});

// Create a post
router.post("/", auth, async (req, res) => {
  try {
    const text = String(req.body.text ?? req.body.content ?? "").trim();
    const imageUrl = String(req.body.imageUrl ?? req.body.image ?? "").trim();

    if (!text && !imageUrl) {
      return res.status(400).json({ message: "Post text or image is required" });
    }

    const authorId = req.user.id || req.user._id;
    const username = resolveDisplayName(req.user, "Member");

    const post = await Post.create({
      authorId,
      username,
      text,
      imageUrl,
      likes: [],
      comments: [],
    });

    return res.status(201).json(normalizePost(post));
  } catch (err) {
    return res.status(500).json({ message: "Failed to create post", error: err.message });
  }
});

// Toggle like on a post
router.post("/:id/like", auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const userId = String(req.user.id || req.user._id);
    const likes = Array.isArray(post.likes) ? post.likes.map(String) : [];
    const index = likes.indexOf(userId);

    if (index === -1) {
      post.likes.push(userId);
    } else {
      post.likes.splice(index, 1);
    }

    await post.save();
    return res.json(normalizePost(post));
  } catch (err) {
    return res.status(500).json({ message: "Failed to toggle like", error: err.message });
  }
});

// Shared comment handler (supports both /:id/comment and /:id/comments)
async function handleAddComment(req, res) {
  try {
    const rawText = req.body.text ?? req.body.comment ?? req.body.content ?? "";
    const text = String(rawText).trim();

    if (!text) {
      return res.status(400).json({ message: "Comment text is required" });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const authorId = req.user.id || req.user._id;
    const username = resolveDisplayName(req.user, "Member");

    post.comments.push({
      authorId,
      username,
      text,
      createdAt: new Date(),
    });

    await post.save();
    return res.status(201).json(normalizePost(post));
  } catch (err) {
    return res.status(500).json({ message: "Failed to add comment", error: err.message });
  }
}

router.post("/:id/comment", auth, handleAddComment);
router.post("/:id/comments", auth, handleAddComment);

// Delete a post (owner only)
router.delete("/:id", auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const userId = String(req.user.id || req.user._id);
    if (String(post.authorId) !== userId) {
      return res.status(403).json({ message: "Not authorized to delete this post" });
    }

    await post.deleteOne();
    return res.json({ message: "Post deleted", id: req.params.id });
  } catch (err) {
    return res.status(500).json({ message: "Failed to delete post", error: err.message });
  }
});

module.exports = router;