// Usuário logado, como o resto do app o enxerga (nunca inclui senha nem token).
export type SessionUser = {
  userId: number;
  login: string;
};
