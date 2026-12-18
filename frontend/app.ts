import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

interface Livro {
  id: number;
  titulo: string;
  autor: string;
  ano: number;
}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private http = inject(HttpClient);
  private readonly api = '/livros'; // o proxy (proxy.conf.json) repassa para o backend na porta 3000

  livros = signal<Livro[]>([]);
  mensagem = signal('');
  erro = signal('');
  // null = criando um livro novo; número = editando o livro com esse id
  editandoId = signal<number | null>(null);

  form = { titulo: '', autor: '', ano: null as number | null };

  private platformId = inject(PLATFORM_ID);

  ngOnInit(): void {
    // No servidor (SSR) não há navegador para chamar a API, então carregamos só no cliente
    if (isPlatformBrowser(this.platformId)) {
      this.carregar();
    }
  }

  // READ
  carregar(): void {
    this.http.get<Livro[]>(this.api).subscribe({
      next: (dados) => this.livros.set(dados),
      error: (e) => this.mostrarErro(e),
    });
  }

  // CREATE ou UPDATE, dependendo de estar editando ou não
  salvar(): void {
    this.limparAvisos();

    const titulo = this.form.titulo.trim();
    const autor = this.form.autor.trim();
    const ano = this.form.ano;

    if (!titulo || !autor || ano === null) {
      this.erro.set('Preencha título, autor e ano.');
      return;
    }

    const dados = { titulo, autor, ano };
    const id = this.editandoId();

    if (id === null) {
      this.http.post<Livro>(this.api, dados).subscribe({
        next: () => {
          this.mensagem.set('Livro cadastrado com sucesso!');
          this.cancelar();
          this.carregar();
        },
        error: (e) => this.mostrarErro(e),
      });
    } else {
      this.http.put<Livro>(`${this.api}/${id}`, dados).subscribe({
        next: () => {
          this.mensagem.set('Livro atualizado com sucesso!');
          this.cancelar();
          this.carregar();
        },
        error: (e) => this.mostrarErro(e),
      });
    }
  }

  // Coloca os dados do livro no formulário para edição
  editar(livro: Livro): void {
    this.limparAvisos();
    this.editandoId.set(livro.id);
    this.form = { titulo: livro.titulo, autor: livro.autor, ano: livro.ano };
  }

  // DELETE
  excluir(livro: Livro): void {
    this.limparAvisos();
    if (!confirm(`Deseja realmente apagar "${livro.titulo}"?`)) return;

    this.http.delete<{ mensagem: string }>(`${this.api}/${livro.id}`).subscribe({
      next: (resposta) => {
        this.mensagem.set(resposta.mensagem);
        if (this.editandoId() === livro.id) this.cancelar();
        this.carregar();
      },
      error: (e) => this.mostrarErro(e),
    });
  }

  // Limpa o formulário e volta ao modo "novo livro"
  cancelar(): void {
    this.editandoId.set(null);
    this.form = { titulo: '', autor: '', ano: null };
  }

  private limparAvisos(): void {
    this.mensagem.set('');
    this.erro.set('');
  }

  private mostrarErro(e: HttpErrorResponse): void {
    // O backend envia { erro: "..." } quando algo dá errado
    this.erro.set(e.error?.erro ?? 'Não foi possível falar com o servidor. Ele está rodando?');
  }
}
