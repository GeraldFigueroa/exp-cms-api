const mongoose = require('mongoose');

async function conectarDB() {
    try {
        if (!process.env.MONGO_URI) {
            throw new Error('La variable de entorno MONGO_URI no está definida');
        }

        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB conectado correctamente');
    } catch (error) {
        console.error('Error al conectar MongoDB:', error.message);
        process.exit(1);
    }
}

module.exports = conectarDB;
