// backend-node.js
// Este é o backend que serve os dados do MongoDB para o frontend.
// Ele expõe as APIs /api/salas, /api/tabelas e /api/dados.

// Importa os módulos necessários
import express from 'express';
import { MongoClient } from 'mongodb';
import cors from 'cors'; // Middleware para habilitar o CORS

// --- Configurações do servidor ---
// Versão da API
const VERSION = "1.0.3";
// String de conexão do seu cluster MongoDB.
const MONGO_URI = "mongodb+srv://rivaldosp:TecBin24@cluster0.jco0sqs.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0";
// Nome do banco de dados no MongoDB.
const DB_NAME = "TecBoate";

const app = express();
const port = 3000;

// Habilita o CORS para permitir que o frontend faça requisições
// O frontend pode estar em uma origem diferente, então isso é crucial.
app.use(cors());
app.use(express.json());

// Variável para armazenar a conexão com o banco de dados
let db;

// Função para converter data do formato YYYY-MM-DD para DD/MM/YYYY
function convertDateFormat(dateString) {
    if (!dateString) return null;
    const [year, month, day] = dateString.split('-');
    return `${day}/${month}/${year}`;
}

// Função para conectar ao MongoDB
async function connectToMongoDB() {
    try {
        const client = await MongoClient.connect(MONGO_URI);
        db = client.db(DB_NAME);
        console.log("Conectado ao MongoDB com sucesso!");
    } catch (error) {
        console.error("Erro ao conectar ao MongoDB:", error);
        // Em um ambiente de produção, você pode querer sair do processo aqui
        process.exit(1);
    }
}

// Rota de API para obter a lista de coleções (tabelas)
app.get('/api/tabelas', async (req, res) => {
    try {
        // Obtém a lista de todas as coleções no banco de dados
        const collections = await db.listCollections().toArray();
        const collectionNames = collections.map(col => col.name);
        res.status(200).json(collectionNames);
    } catch (error) {
        console.error("Erro ao buscar a lista de tabelas:", error);
        res.status(500).json({ error: "Erro ao buscar a lista de tabelas." });
    }
});

// Rota de API para obter a lista de salas
app.get('/api/salas', async (req, res) => {
    try {
        // Acessa a coleção 'sala'
        const collection = db.collection('sala');
        
        // Busca todos os documentos da coleção e projeta apenas 'idsala' e 'nomesala'
        const salas = await collection.find({}, { projection: { idsala: 1, nomesala: 1, _id: 0 } }).toArray();

        // Limpa os espaços em branco dos valores
        const salasLimpos = salas.map(sala => ({
            idsala: sala.idsala ? sala.idsala.trim() : null,
            nomesala: sala.nomesala ? sala.nomesala.trim() : null
        }));

        // Retorna a lista de objetos
        res.status(200).json(salasLimpos);
    } catch (error) {
        console.error("Erro ao buscar a lista de salas:", error);
        res.status(500).json({ error: "Erro ao buscar a lista de salas." });
    }
});

// Rota de API para obter os dados com base nos filtros
app.get('/api/dados', async (req, res) => {
    const { colecao, idsala, data_inicial, data_final } = req.query;

    // Valida os parâmetros da requisição
    if (!colecao || !idsala || !data_inicial || !data_final) {
        return res.status(400).json({ error: "Parâmetros 'colecao', 'idsala', 'data_inicial' e 'data_final' são obrigatórios." });
    }

    try {
        // Converte as datas recebidas para o formato esperado pelo MongoDB
        const formattedDataInicial = convertDateFormat(data_inicial);
        const formattedDataFinal = convertDateFormat(data_final);

        // --- Nova função de log ---
        const now = new Date();
        const formattedDate = now.toLocaleDateString('pt-BR');
        const formattedTime = now.toLocaleTimeString('pt-BR');
        console.log(`Busca realizada em ${formattedDate} ${formattedTime} na tabela: ${colecao} (Período: ${formattedDataInicial} a ${formattedDataFinal})`);
        // --- Fim da função de log ---
        
        // Busca a coleção especificada
        const collection = db.collection(colecao);
        
        // Constrói a consulta com base nos parâmetros, limpando o valor recebido
        const query = { 
            idsala: idsala.trim(), 
            dia_movimento: { 
                $gte: formattedDataInicial, 
                $lte: formattedDataFinal 
            }
        };
        
        // Busca os documentos que correspondem à consulta
        const data = await collection.find(query).toArray();
        
        res.status(200).json(data);
    } catch (error) {
        console.error("Erro ao buscar dados:", error);
        res.status(500).json({ error: "Não foi possível carregar os dados. Verifique se a coleção e os parâmetros estão corretos." });
    }
});

// Inicia o servidor depois de conectar ao MongoDB
connectToMongoDB().then(() => {
    app.listen(port, () => {
        console.log(`Backend TecBoate v${VERSION} rodando em http://localhost:${port}`);
    });
});