import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import uploadRoutes from './routes/upload.mjs';
import errorHandler from './middleware/errorHandler.mjs';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use('/upload', uploadRoutes);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`S3 upload API listening on http://localhost:${PORT}`);
});
