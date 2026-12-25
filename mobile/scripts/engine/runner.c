/*
 * Starts a program in a group of its own, so that it can be ended together with everything it
 * started. The first line says which group that is. The program gets its arguments as they are.
 */
#include <stdio.h>
#include <string.h>
#include <errno.h>
#include <unistd.h>

int main(int argc, char **argv) {
  if (argc < 2) return 2;
  /* It fails for a program that leads a group already, which is just as good. */
  if (setsid() < 0 && getpgrp() != getpid()) return 3;
  printf("grabmux-group %d\n", (int)getpid());
  fflush(stdout);
  execv(argv[1], argv + 1);
  fprintf(stderr, "%s: %s\n", argv[1], strerror(errno));
  return 127;
}
