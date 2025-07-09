const express = require("express");
const cors = require("cors");
const app = express();
const port = 3000;
// Load environment variables from .env file
require("dotenv").config();

app.use(express.json());
app.use(cors());

app.get("/", (req, res) => {
  res.send("Hello World!");
});

const { MongoClient, ServerApiVersion } = require("mongodb");
const uri =
  `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.nxpfiol.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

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

    app.get("/users", async (req, res) => {
      const query = {};
      const cursor = usersCollection.find(query);
      const users = await cursor.toArray();
      res.send(users);
    });

    app.post("/users", async (req, res) => {
      const user = req.body;
      const result = await usersCollection.insertOne(user);
      res.send(result);
    });

    app.get("/donationRequest", async (req, res) => {
      const query = {};
      const cursor = bloodRequestsCollection.find(query);
      const requests = await cursor.toArray();
      res.send(requests);
    });

    app.post("/donationRequest", async (req, res) => {
      const request = req.body;
      const result = await bloodRequestsCollection.insertOne(request);
      res.send(result);
    });

    app.get("/donationRequest/:email", async (req, res) => {
      const email = req.params.email;
      const query = { email: email };
      const cursor = bloodRequestsCollection.find(query);
      const requests = await cursor.toArray();
      res.send(requests);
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
