import { MongoClient } from 'mongodb';
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { ObjectId } from 'mongodb';
const app = express();
app.use(cors());
const port = process.env.NEXT_PUBLIC_API_BASE_URL || 5000

const mongoUri = process.env.DB_CLIENT || process.env.DB_CLEINT;

if (!mongoUri) {
  throw new Error('MongoDB connection string is missing: set DB_CLIENT in .env');
}

const client = new MongoClient(mongoUri);
export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}


app.get('/', (req, res) => {
  res.send('Hello World!')
})

const database = client.db("equipment_rental");
const equipments = database.collection("equipments");

app.get('/all-equipments', async (req, res) => {
  const result = await equipments.find(
    {},
    {
      projection: {
        owner: 0
      }
    }
  ).toArray();

  res.send(result);
});

app.get('/equipments/pending', async (req, res) => {
  
  const result = await equipments
    .find({ status: "pending" })
    .toArray();

  res.send(result);
});
app.get('/equipments', async (req, res) => {
  
  const result = await equipments
    .find({ status: "approved" })
    .toArray();

  res.send(result);
});

/* app.get('/equipments', async (req, res) => {
  const cursor = equipments.find({});
  const result = await cursor.toArray();
  res.send(result);
}) */

app.get('/equipments/:id', async (req, res) => {

    const id = req.params.id;

    const result = await equipments.findOne({
        _id: new ObjectId(id)
    });

    res.send(result);

});

app.get('/home-equipments', async (req, res) => {

  const result = await equipments
    .find({ status: "approved" })
    .sort({ _id: -1 })
    .limit(6)
    .toArray();

  res.send(result);

});

app.get('/owner-equipments', async (req, res) => {
  const email = req.query.email;

  const result = await equipments
    .find({ "owner.email": email })
    .toArray();

  res.send(result);
});

const users = database.collection("user");

app.get('/owner', async (req, res) => {
  const cursor = users.find({});
  const result = await cursor.toArray();
  const owner = result.filter((el) => el.role == "owner")
  res.send(owner);
})
app.get('/users', async (req, res) => {
  const cursor = users.find({});
  const result = await cursor.toArray();
  const owner = result.filter((el) => el.role == "customer")
  res.send(owner);
})


app.listen(port, () => {
  console.log(`Example app listening on port ${port}`)
})