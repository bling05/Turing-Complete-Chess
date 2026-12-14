# Bubble sort: walk along the list, swapping any neighbors in the wrong order.
# After each pass the biggest number left has bubbled to the end.
a = [5, 8, 2, 6, 1, 7, 4, 3]
n = len(a)
plot(i, j)
for i in range(n - 1):
    for j in range(n - 1 - i):
        if a[j] > a[j + 1]:
            a[j], a[j + 1] = a[j + 1], a[j]
