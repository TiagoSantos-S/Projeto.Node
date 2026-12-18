const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();
const porta = 3000;

app.use(express.json());
app.use(cors());


// ---------- Erro personalizado ----------
class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

// ---------- Validação dos dados do livro ----------
function validarLivro(corpo) {
  const titulo = typeof corpo.titulo === 'string' ? corpo.titulo.trim() : '';
  const autor = typeof corpo.autor === 'string' ? corpo.autor.trim() : '';
  const ano = Number(corpo.ano);

  if (!titulo) throw new ErroHttp(400, 'O título é obrigatório');
  if (!autor) throw new ErroHttp(400, 'O autor é obrigatório');
  if (!Number.isInteger(ano) || ano < 0 || ano > 2100) {
    throw new ErroHttp(400, 'O ano deve ser um número inteiro válido');
  }

  return { titulo, autor, ano };
}

// ---------- Busca um livro pelo id (ou dá erro 404) ----------
async function buscarLivroOu404(id) {
  const [linhas] = await pool.query('SELECT * FROM livros WHERE id = ?', [id]);
  if (linhas.length === 0) throw new ErroHttp(404, 'Livro não encontrado');
  return linhas[0];
}

// ---------- READ ----------
app.get('/livros', async (req, res) => {
  const [linhas] = await pool.query('SELECT * FROM livros ORDER BY id');
  res.json(linhas);
});

app.get('/livros/ordenado/ano', async (req, res) => {
  const [linhas] = await pool.query('SELECT * FROM livros ORDER BY ano');
  res.json(linhas);
});

app.get('/livros/ordenado/titulo/alfabeto', async (req, res) => {
  const [linhas] = await pool.query('SELECT * FROM livros ORDER BY titulo');
  res.json(linhas);
});

app.get('/livros/ordenado/titulo/:inicial', async (req, res) => {
  const [linhas] = await pool.query(
    'SELECT * FROM livros WHERE titulo LIKE ? ORDER BY titulo',
    [req.params.inicial + '%']
  );
  res.json(linhas);
});

app.get('/livros/:id', async (req, res) => {
  const livro = await buscarLivroOu404(req.params.id);
  res.json(livro);
});

// ---------- CREATE ----------
app.post('/livros', async (req, res) => {
  const { titulo, autor, ano } = validarLivro(req.body);

  const [resultado] = await pool.query(
    'INSERT INTO livros (titulo, autor, ano) VALUES (?, ?, ?)',
    [titulo, autor, ano]
  );

  res.status(201).json({ id: resultado.insertId, titulo, autor, ano });
});

// ---------- UPDATE ----------
app.put('/livros/:id', async (req, res) => {
  await buscarLivroOu404(req.params.id); // garante que existe
  const { titulo, autor, ano } = validarLivro(req.body);

  await pool.query(
    'UPDATE livros SET titulo = ?, autor = ?, ano = ? WHERE id = ?',
    [titulo, autor, ano, req.params.id]
  );

  const livroAtualizado = await buscarLivroOu404(req.params.id);
  res.json(livroAtualizado);
});

// ---------- DELETE ----------
app.delete('/livros/:id', async (req, res) => {
  await buscarLivroOu404(req.params.id); // garante que existe
  await pool.query('DELETE FROM livros WHERE id = ?', [req.params.id]);

  res.json({ mensagem: 'Livro apagado com sucesso' });
});

// ---------- Rota não encontrada ----------
app.use((req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada' });
});

// ---------- Tratamento central de erros ----------
app.use((err, req, res, next) => {
  if (err instanceof ErroHttp) {
    return res.status(err.status).json({ erro: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'JSON inválido no corpo da requisição' });
  }

  console.error(err);
  res.status(500).json({ erro: 'Erro interno do servidor' });
});

app.listen(porta, () => {
  console.log(`Servidor rodando na porta ${porta}`);
});
