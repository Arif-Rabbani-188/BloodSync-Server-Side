const express = require("express");
const cors = require("cors");
const app = express();
const port = 3000;

const admin = require("firebase-admin");
// Load environment variables from .env file
require("dotenv").config();
const stripe = require("stripe")(process.env.PAYMENT_GETWAY_KEY);

const decoderKey = Buffer.from(
  process.env.FIREBASE_ADMIN_SDK,
  "base64"
).toString("utf8");
const serviceAccount = JSON.parse(decoderKey);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

app.use(express.json());
app.use(cors());

app.get("/", (req, res) => {
  res.send("Hello World!");
});

const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const e = require("express");
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.nxpfiol.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    // await client.connect();
    const db = client.db("bloodSync");
    const usersCollection = db.collection("users");
    const bloodRequestsCollection = db.collection("donationRequest");
    const blogsCollection = db.collection("blogs");
    const fundingsCollection = db.collection("fundings");
    const messagesCollection = db.collection('messages');

    // Middleware to log request headers

    const varifyFBToken = async (req, res, next) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Unauthorized access" });
      }
      const token = authHeader.split(" ")[1];
      if (!token) {
        return res.status(401).json({ error: "Unauthorized access" });
      }

      // vefify the token
      try {
        const decodedToken = await admin.auth().verifyIdToken(token);
        req.decoded = decodedToken; // Attach the decoded token to the request object
      } catch (error) {
        console.error("Error verifying token:", error);
        return res.status(401).json({ error: "Unauthorized access" });
      }

      next();
    };

    // varify admin role
    const varifyAdmin = async (req, res, next) => {
      if (!req.decoded || !req.decoded.email) {
        return res.status(401).json({ error: "Unauthorized access" });
      }
      const requesterEmail = req.decoded.email;
      const requesterAccount = await usersCollection.findOne({
        email: requesterEmail,
      });
      if (!requesterAccount || (requesterAccount.role !== "admin" && requesterAccount.role !== "volunteer")) {
        return res.status(403).json({ error: "Forbidden access" });
      }
      next();
    };

    app.get("/users",varifyFBToken, async (req, res) => {
      const query = {};
      const cursor = usersCollection.find(query);
      const users = await cursor.toArray();
      res.send(users);
    });

    // ✅ GET user role by email
    app.get("/users/role", async (req, res) => {
      const email = req.query.email;
      if (!email) {
        return res.status(400).json({ error: "Email query is required" });
      }

      const user = await usersCollection.findOne({ email: email });

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json({ role: user.role || "user" });
    });

    app.post("/users", async (req, res) => {
      const user = req.body;
      const result = await usersCollection.insertOne(user);
      res.send(result);
    });

    app.get("/users/:email",  async (req, res) => {
      const email = req.params.email;
      const query = { email: email };
      const user = await usersCollection.findOne(query);
      if (!user) {
        return res.status(404).send("User not found");
      }
      res.send(user);
    });

    app.patch("/users/:email", async (req, res) => {
      const email = req.params.email;
      const updatedUser = req.body;
      const filter = { email: email };
      const options = { upsert: true };
      const updateDoc = {
        $set: updatedUser,
      };
      const result = await usersCollection.updateOne(
        filter,
        updateDoc,
        options
      );
      res.send(result);
    });

    app.get("/donationRequest/:email", async (req, res) => {
      const email = req.params.email;
      const query = {
        requesterEmail: email,
      };
      const cursor = bloodRequestsCollection.find(query).sort({ _id: -1 });
      const requests = await cursor.toArray();
      res.send(requests);
    });

    app.get("/donationRequestById/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const request = await bloodRequestsCollection.findOne(query);
      if (!request) {
        return res.status(404).send("Request not found");
      }
      res.send(request);
    });

    app.put("/donationRequestById/:id", async (req, res) => {
      const { id } = req.params;
      const updatedData = req.body;

      try {
        const result = await bloodRequestsCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: updatedData }
        );

        if (result.modifiedCount > 0) {
          res.send({ success: true });
        } else {
          res.status(404).send({
            success: false,
            message: "Request not found or unchanged",
          });
        }
      } catch (error) {
        console.error("Update error:", error);
        res
          .status(500)
          .send({ success: false, message: "Internal server error" });
      }
    });

    app.patch("/donationRequestById/:id", async (req, res) => {
      const id = req.params.id;
      const updatedRequest = req.body;
      const filter = { _id: new ObjectId(id) };
      const options = { upsert: true };
      const updateDoc = {
        $set: updatedRequest,
      };
      const result = await bloodRequestsCollection.updateOne(
        filter,
        updateDoc,
        options
      );
      res.send(result);
    });

    app.delete("/donationRequestById/:id", varifyFBToken, async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await bloodRequestsCollection.deleteOne(query);
      if (result.deletedCount === 0) {
        return res.status(404).send("Request not found");
      }
      res.send(result);
    });

    app.get("/donationRequest", async (req, res) => {
      const query = {};
      const cursor = bloodRequestsCollection.find(query).sort({ _id: -1 });
      const requests = await cursor.toArray();
      res.send(requests);
    });

    app.post("/donationRequest", async (req, res) => {
      const request = req.body;
      const result = await bloodRequestsCollection.insertOne(request);
      res.send(result);
    });

    // 1. CREATE blog (POST)
    app.post("/blogs", async (req, res) => {
      const newBlog = req.body;
      const result = await blogsCollection.insertOne(newBlog);
      res.send(result);
    });
    // 2. GET all blogs (optional filter by status)
    app.get("/blogs", async (req, res) => {
      const status = req.query.status;
      const query = status ? { status } : {};
      const blogs = await blogsCollection.find(query).toArray();
      res.send(blogs);
    });

    // 3. GET single blog by ID
    app.get("/blogs/:id", async (req, res) => {
      const id = req.params.id;
      const blog = await blogsCollection.findOne({ _id: new ObjectId(id) });
      res.send(blog);
    });

    // 4. UPDATE blog content (PUT)
    app.put("/blogs/:id", async (req, res) => {
      const id = req.params.id;
      const { title, thumbnail, content } = req.body;
      const update = {
        $set: { title, thumbnail, content },
      };
      const result = await blogsCollection.updateOne(
        { _id: new ObjectId(id) },
        update
      );
      res.send(result);
    });

    // 5. CHANGE blog status (PATCH)
    app.patch("/blogs/:id", async (req, res) => {
      const { status } = req.body;
      const blogId = req.params.id;

      try {
        const result = await blogsCollection.updateOne(
          { _id: new ObjectId(blogId) },
          { $set: { status } }
        );

        if (result.matchedCount === 0) {
          return res.status(404).json({ message: "Blog not found" });
        }

        res.json({ message: "Blog status updated", status });
      } catch (err) {
        console.error("Update failed:", err);
        res.status(500).json({ message: "Failed to update blog" });
      }
    });

    // 6. DELETE blog
    app.delete("/blogs/:id", async (req, res) => {
      const id = req.params.id;
      const result = await blogsCollection.deleteOne({ _id: new ObjectId(id) });
      res.send(result);
    });

    // 👍 LIKE / UNLIKE a blog
    app.patch("/blogs/:id/like", async (req, res) => {
      const { id } = req.params;
      const email = req.body.email;

      try {
        const blog = await blogsCollection.findOne({ _id: new ObjectId(id) });

        if (!blog) {
          return res.status(404).json({ message: "Blog not found" });
        }

        const hasLiked = blog.likedBy?.includes(email);

        const updateDoc = hasLiked
          ? {
              $inc: { likes: -1 },
              $pull: { likedBy: email },
            }
          : {
              $inc: { likes: 1 },
              $addToSet: { likedBy: email },
            };

        await blogsCollection.updateOne({ _id: new ObjectId(id) }, updateDoc);

        res.json({
          message: hasLiked ? "Unliked the blog" : "Liked the blog",
          liked: !hasLiked,
        });
      } catch (err) {
        console.error("Toggle like failed:", err);
        res.status(500).json({ message: "Internal Server Error" });
      }
    });

    // comment api

    // 💬 ADD a comment to a blog
    app.patch("/blogs/:id/comment", async (req, res) => {
      const { id } = req.params;
      const comment = req.body;

      if (!comment || !comment.message || !comment.email) {
        return res.status(400).json({ message: "Invalid comment data." });
      }

      try {
        const result = await blogsCollection.updateOne(
          { _id: new ObjectId(id) },
          { $push: { comments: comment } }
        );

        if (result.modifiedCount === 0) {
          return res.status(404).json({ message: "Blog not found" });
        }

        res.json({ message: "Comment added successfully" });
      } catch (err) {
        console.error("Comment failed:", err);
        res.status(500).json({ message: "Internal Server Error" });
      }
    });

    // ❌ DELETE a comment from a blog (without Firebase verification)
    app.delete("/blogs/:id/comment", async (req, res) => {
      const { id } = req.params;
      const { email, message } = req.body;

      if (!email || !message) {
        return res.status(400).json({ error: "Missing email or message" });
      }

      try {
        const result = await blogsCollection.updateOne(
          { _id: new ObjectId(id) },
          {
            $pull: {
              comments: {
                email,
                message,
              },
            },
          }
        );

        if (result.modifiedCount === 0) {
          return res
            .status(404)
            .json({ error: "Comment not found or already deleted" });
        }

        res.json({ message: "Comment deleted successfully" });
      } catch (err) {
        console.error("❌ Delete error:", err);
        res.status(500).json({ error: "Internal Server Error" });
      }
    });

    app.post("/create-payment-intent", varifyFBToken, async (req, res) => {
      const { amount } = req.body;

      try {
        const paymentIntent = await stripe.paymentIntents.create({
          amount: amount * 100, // convert dollars to cents
          currency: "usd",
          payment_method_types: ["card"],
        });

        res.send({
          clientSecret: paymentIntent.client_secret,
        });
      } catch (err) {
        console.error(err.message);
        res.status(500).send({ error: "Failed to create payment intent" });
      }
    });

    // POST a new funding
    app.post("/fundings", async (req, res) => {
      const funding = req.body;
      funding.date = new Date();
      try {
        const result = await fundingsCollection.insertOne(funding);
        res.status(201).json(result);
      } catch (err) {
        res.status(500).json({ message: "Failed to add funding" });
      }
    });

    // GET all fundings
    app.get("/fundings", async (req, res) => {
      try {
        const fundings = await fundingsCollection
          .find()
          .sort({ date: -1 })
          .toArray();
        res.json(fundings);
      } catch (err) {
        res.status(500).json({ message: "Failed to retrieve fundings" });
      }
    });

    // Customer reviews

    app.post("/api/messages", async (req, res) => {
      const { name, email, phone, message, createdAt } = req.body;

      // Basic validation
      if (!name || !email || !phone || !message) {
        return res.status(400).json({ error: "All fields are required." });
      }

      const newMessage = {
        name,
        email,
        phone,
        message,
        createdAt: createdAt ? new Date(createdAt) : new Date(),
      };

      const result = await messagesCollection.insertOne(newMessage);

      res.status(201).json({
        message: "Message saved successfully",
        id: result.insertedId,
      });
    });

    app.get("/api/messages", async (req, res) => {
      try {
        const messages = await messagesCollection.find().toArray();
        res.status(200).json(messages);
      } catch (error) {
        console.error("Error fetching messages:", error);
        res.status(500).json({ error: "Failed to fetch messages" });
      }
    });

    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
  }
}
run().catch(console.dir);

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
