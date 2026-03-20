var express = require('express');
var router = express.Router();

let inventorySchema = require('../schemas/inventories');

function normalizeQuantity(quantity) {
  let q = Number(quantity);
  return Number.isFinite(q) ? q : NaN;
}

// GET /api/v1/inventories
// Return all inventory documents (joined with product).
router.get('/', async function (req, res, next) {
  let data = await inventorySchema
    .find({})
    .populate({ path: 'product' });
  res.send(data);
});

// GET /api/v1/inventories/:id
// Return inventory by inventory _id (joined with product).
router.get('/:id', async function (req, res, next) {
  try {
    let result = await inventorySchema
      .findOne({ _id: req.params.id })
      .populate({ path: 'product' });

    if (result) {
      res.status(200).send(result);
    } else {
      res.status(404).send({ message: 'ID NOT FOUND' });
    }
  } catch (error) {
    res.status(404).send({ message: 'ID NOT FOUND' });
  }
});

// POST /api/v1/inventories/stock/add
// Body: { product, quantity }
router.post('/stock/add', async function (req, res, next) {
  try {
    let product = req.body.product;
    let quantity = normalizeQuantity(req.body.quantity);
    if (!product) return res.status(400).send({ message: 'product is required' });
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return res.status(400).send({ message: 'quantity must be a positive number' });
    }

    let result = await inventorySchema.findOneAndUpdate(
      { product: product },
      { $inc: { stock: quantity } },
      { new: true }
    );

    if (!result) return res.status(404).send({ message: 'INVENTORY NOT FOUND' });
    await result.populate({ path: 'product' });
    res.send(result);
  } catch (error) {
    res.status(400).send({ message: error.message });
  }
});

// POST /api/v1/inventories/stock/remove
// Body: { product, quantity }
router.post('/stock/remove', async function (req, res, next) {
  try {
    let product = req.body.product;
    let quantity = normalizeQuantity(req.body.quantity);
    if (!product) return res.status(400).send({ message: 'product is required' });
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return res.status(400).send({ message: 'quantity must be a positive number' });
    }

    // Atomic check: stock must be >= quantity.
    let result = await inventorySchema.findOneAndUpdate(
      { product: product, stock: { $gte: quantity } },
      { $inc: { stock: -quantity } },
      { new: true }
    );

    if (!result) {
      return res.status(400).send({ message: 'INSUFFICIENT STOCK' });
    }

    await result.populate({ path: 'product' });
    res.send(result);
  } catch (error) {
    res.status(400).send({ message: error.message });
  }
});

// POST /api/v1/inventories/reservation
// Body: { product, quantity }
// Atomic: decrease stock, increase reserved.
router.post('/reservation', async function (req, res, next) {
  try {
    let product = req.body.product;
    let quantity = normalizeQuantity(req.body.quantity);
    if (!product) return res.status(400).send({ message: 'product is required' });
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return res.status(400).send({ message: 'quantity must be a positive number' });
    }

    let result = await inventorySchema.findOneAndUpdate(
      { product: product, stock: { $gte: quantity } },
      { $inc: { stock: -quantity, reserved: quantity } },
      { new: true }
    );

    if (!result) {
      return res.status(400).send({ message: 'INSUFFICIENT STOCK' });
    }

    await result.populate({ path: 'product' });
    res.send(result);
  } catch (error) {
    res.status(400).send({ message: error.message });
  }
});

// POST /api/v1/inventories/sold
// Body: { product, quantity }
// Atomic: decrease reserved, increase soldCount.
router.post('/sold', async function (req, res, next) {
  try {
    let product = req.body.product;
    let quantity = normalizeQuantity(req.body.quantity);
    if (!product) return res.status(400).send({ message: 'product is required' });
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return res.status(400).send({ message: 'quantity must be a positive number' });
    }

    let result = await inventorySchema.findOneAndUpdate(
      { product: product, reserved: { $gte: quantity } },
      { $inc: { reserved: -quantity, soldCount: quantity } },
      { new: true }
    );

    if (!result) {
      return res.status(400).send({ message: 'INSUFFICIENT RESERVED' });
    }

    await result.populate({ path: 'product' });
    res.send(result);
  } catch (error) {
    res.status(400).send({ message: error.message });
  }
});

module.exports = router;

