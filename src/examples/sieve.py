# The sieve of Eratosthenes: cross out every multiple of each prime.
# What's left standing, the 1s, are the primes below 30.
prime = [1] * 30
prime[0] = 0
prime[1] = 0
p = 2
k = 0
plot(p, k)
while p * p < 30:
    if prime[p] == 1:
        k = p * p
        while k < 30:
            prime[k] = 0
            k += p
    p += 1
