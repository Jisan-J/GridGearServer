import { MongoClient } from 'mongodb';
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { ObjectId } from 'mongodb';
const app = express();
app.use(cors());
app.use(express.json());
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




const database = client.db("equipment_rental");
const equipments = database.collection("equipments");
const bookings = database.collection("bookings");






app.get('/', (req, res) => {
  res.send('Hello World!')
})









app.get('/all-equipments', async (req, res) => {
  const result = await equipments.find({}).toArray();
  res.send(result);
});

app.get('/equipments/pending', async (req, res) => {

  const result = await equipments
    .find({ status: "pending" })
    .toArray();

  res.send(result);
});
/* app.get('/equipments', async (req, res) => {
  
 
  const result = await equipments
    .find({ status: "approved" })
    .toArray();

  res.send(result);
});
 */
app.get('/equipments', async (req, res) => {
  const query = { status: "approved" };
  console.log(req.query);
  if (req.query) {
    if (req.query.category) {
      query.category = req.query.category;
    }
    if (req.query.rentalType) {
      query.rentalType = req.query.rentalType

    }
    if (req.query.price === "0-5k") {
      query.rentalPrice = {
        $gte: 0,
        $lte: 5000
      };
    }

    if (req.query.price === "5k-10k") {
      query.rentalPrice = {
        $gt: 5000,
        $lte: 10000
      };
    }

    if (req.query.price === "10k-20k") {
      query.rentalPrice = {
        $gt: 10000,
        $lte: 20000
      };
    }

    if (req.query.price === "20k+") {
      query.rentalPrice = {
        $gt: 20000
      };
    }
    if (req.query.search) {
    query.$or = [
        {
            name: {
                $regex: req.query.search,
                $options: "i"
            }
        },
        {
            category: {
                $regex: req.query.search,
                $options: "i"
            }
        },
        {
            location: {
                $regex: req.query.search,
                $options: "i"
            }
        }
    ];
}
  }
  // Sorting condition
  let sort = {};

  if (req.query.sort === "low-to-high") {
    sort = { rentalPrice: 1 };
  } 
  else if (req.query.sort === "high-to-low") {
    sort = { rentalPrice: -1 };
  } 
  else if (req.query.sort === "recent") {
    sort = { _id: -1 };
  }

  const result = await equipments
    .find(query)
    .sort(sort)
    .toArray();

  res.send(result);
})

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



app.post("/equipments", async (req, res) => {
  const equipment = req.body;

  const result = await equipments.insertOne({
    ...equipment,
    status: "pending",
  });

  res.send(result);
});



/* booking */

app.post("/bookings", async (req, res) => {
  try {
    const bookingData = req.body;

    const {
      equipmentId,
      quantity,
      startDate,
      endDate,
      phone,
      deliveryAddress,
      specialInstructions
    } = bookingData;

    // Validate required fields
    if (
      !equipmentId ||
      !quantity ||
      !startDate ||
      !endDate ||
      !phone ||
      !deliveryAddress
    ) {
      return res.status(400).send({
        success: false,
        message: "Please provide all required information"
      });
    }

    // Validate equipment ID
    if (!ObjectId.isValid(equipmentId)) {
      return res.status(400).send({
        success: false,
        message: "Invalid equipment ID"
      });
    }

    // Find equipment from database
    const equipment = await equipments.findOne({
      _id: new ObjectId(equipmentId),
      status: "approved"
    });

    if (!equipment) {
      return res.status(404).send({
        success: false,
        message: "Equipment not found"
      });
    }

    const bookingQuantity = Number(quantity);

    if (
      !Number.isInteger(bookingQuantity) ||
      bookingQuantity < 1 ||
      bookingQuantity > equipment.availableQuantity
    ) {
      return res.status(400).send({
        success: false,
        message: "Invalid quantity"
      });
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(endDate) ||
      endDate < startDate ||
      startDate < new Date().toISOString().slice(0, 10)
    ) {
      return res.status(400).send({
        success: false,
        message: "Invalid rental dates"
      });
    }

    // Create booking document
    const newBooking = {
      equipmentId: equipment._id.toString(),
      equipmentName: equipment.name,
      equipmentImage: equipment.image,

      rentalPrice: equipment.rentalPrice,
      rentalType: equipment.rentalType,

      customer: bookingData.customer,

      owner: equipment.owner,

      quantity: bookingQuantity,
      startDate,
      endDate,

      phone,
      deliveryAddress,
      specialInstructions: specialInstructions || "",

      // Temporary calculation: price per rental period
      totalPrice: equipment.rentalPrice * bookingQuantity,

      payment: {
        status: "unpaid",
        transactionId: null
      },

      createdAt: new Date()
    };

    const result = await bookings.insertOne(newBooking);

    res.status(201).send({
      success: true,
      message: "Booking created successfully",
      insertedId: result.insertedId
    });

  } catch (error) {
    console.error(error);

    res.status(500).send({
      success: false,
      message: "Failed to create booking"
    });
  }
});

/* eta customer email die equipment filter kora j k koita oder dice */
app.get("/customer-bookings", async (req, res) => {
    try {
        const email = req.query.email;

        if (!email) {
            return res.status(400).send({
                success: false,
                message: "Email is required",
            });
        }

        const result = await bookings
            .find({ "customer.email": email })
            .sort({ createdAt: -1 })
            .toArray();

        res.send(result);

    } catch (error) {
        console.error(error);

        res.status(500).send({
            success: false,
            message: "Failed to get customer bookings",
        });
    }
});

app.patch('/equipments/approve/:id', async (req, res) => {
  const id = req.params.id;

  const result = await equipments.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        status: "approved"
      }
    }
  );

  res.send(result);
});


app.delete('/equipments/:id', async (req, res) => {
  const id = req.params.id;

  const result = await equipments.deleteOne({
    _id: new ObjectId(id)
  });

  res.send(result);
});


app.patch("/equipments/:id", async (req, res) => {
  try {
    const id = req.params.id;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        message: "Invalid equipment ID"
      });
    }

    const {
      name,
      description,
      category,
      rentalPrice,
      rentalType,
      location,
      availableQuantity,
      image,
      termsAndConditions
    } = req.body;

    const updatedEquipment = {
      name,
      description,
      category,
      rentalPrice: Number(rentalPrice),
      rentalType,
      location,
      availableQuantity: Number(availableQuantity),
      image,
      termsAndConditions
    };

    const result = await equipments.updateOne(
      { _id: new ObjectId(id) },
      { $set: updatedEquipment }
    );

    if (result.matchedCount === 0) {
      return res.status(404).send({
        message: "Equipment not found"
      });
    }

    res.send({
      success: true,
      message: "Equipment updated successfully"
    });

  } catch (error) {
    res.status(500).send({
      message: "Failed to update equipment"
    });
  }
});



connectToMongoDB().then(() => {
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
});

export default app;