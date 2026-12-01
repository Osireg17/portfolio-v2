from pathlib import Path
import re
import subprocess
import tempfile

root = Path(__file__).resolve().parents[1] / 'src/content/docs/leetcode-patterns'
pages = ['graph-bfs-and-dfs', 'topological-sort', 'union-find',
         'graph-shortest-paths', 'graph-connectivity-reference']
java = '\n'.join(code for name in pages
                 for code in re.findall(r'```java\n(.*?)\n```',
                                        (root / f'{name}.md').read_text(), re.S))

main = r'''
static void require(boolean ok) { if (!ok) throw new AssertionError(); }
static java.util.List<java.util.List<int[]>> weighted(int n, int[][] edges, boolean directed) {
    var g = new java.util.ArrayList<java.util.List<int[]>>();
    for (int i=0;i<n;i++) g.add(new java.util.ArrayList<>());
    for (int[] e:edges) { g.get(e[0]).add(new int[]{e[1],e[2]}); if(!directed)g.get(e[1]).add(new int[]{e[0],e[2]}); }
    return g;
}
static boolean sameScc(java.util.List<java.util.List<Integer>> a, java.util.List<java.util.List<Integer>> b, int n) {
    int[] x=new int[n],y=new int[n];
    for(int i=0;i<a.size();i++)for(int v:a.get(i))x[v]=i;
    for(int i=0;i<b.size();i++)for(int v:b.get(i))y[v]=i;
    for(int u=0;u<n;u++)for(int v=0;v<n;v++)if((x[u]==x[v])!=(y[u]==y[v]))return false;
    return true;
}
static void checkTopo(java.util.List<java.util.List<Integer>> g,int[] order) {
    require(order.length==g.size()); int[] pos=new int[g.size()];
    for(int i=0;i<order.length;i++)pos[order[i]]=i;
    for(int u=0;u<g.size();u++)for(int v:g.get(u))require(pos[u]<pos[v]);
}
static int componentsAfter(int n,int[][] edges,int removedEdge,int removedVertex) {
    var g=new java.util.ArrayList<java.util.List<Integer>>();
    for(int i=0;i<n;i++)g.add(new java.util.ArrayList<>());
    for(int i=0;i<edges.length;i++)if(i!=removedEdge&&edges[i][0]!=removedVertex&&edges[i][1]!=removedVertex){
        g.get(edges[i][0]).add(edges[i][1]);g.get(edges[i][1]).add(edges[i][0]);
    }
    boolean[] seen=new boolean[n];int count=0;
    for(int s=0;s<n;s++)if(s!=removedVertex&&!seen[s]){
        count++;var q=new java.util.ArrayDeque<Integer>();q.offer(s);seen[s]=true;
        while(!q.isEmpty())for(int v:g.get(q.poll()))if(!seen[v]){seen[v]=true;q.offer(v);}
    }
    return count;
}
public static void main(String[] args) {
    long[][] matrix=adjacencyMatrix(3,new int[][]{{0,1,0},{1,2,4},{1,1,7}},true);
    require(matrix[0][1]==0&&matrix[1][0]==Long.MAX_VALUE&&matrix[1][1]==7);
    var g=adjacencyList(6,new int[][]{{0,1},{1,2},{3,4}},false);
    require(componentCount(g)==3);require(!hasUndirectedCycle(g));
    require(java.util.Arrays.equals(distances(g,0),new int[]{0,1,2,-1,-1,-1}));
    require(java.util.Arrays.equals(multiSourceDistances(g,new int[]{0,2,2}),new int[]{0,1,0,-1,-1,-1}));
    require(java.util.Arrays.equals(multiSourceDistances(g,new int[]{}),new int[]{-1,-1,-1,-1,-1,-1}));
    require(hasUndirectedCycle(adjacencyList(3,new int[][]{{0,1},{1,2},{2,0}},false)));
    require(numIslands(new char[][]{{'1','1','0'},{'0','1','0'},{'1','0','1'}})==3);
    var dag=adjacencyList(3,new int[][]{{0,2},{1,2}},true);
    checkTopo(dag,topo(dag));checkTopo(dag,topoDfs(dag));
    var cyc=adjacencyList(2,new int[][]{{0,1},{1,0}},true);
    require(topo(cyc).length==0&&topoDfs(cyc).length==0);
    require(hasCycle(3,new int[][]{{0,1},{1,2},{0,2}}));
    require(!isBipartite(adjacencyList(3,new int[][]{{0,1},{1,2},{2,0}},false)));
    require(isBipartite(adjacencyList(3,new int[][]{{0,1},{1,2}},false)));
    int[][] mst={{0,1,1},{1,2,2},{0,2,4}};
    require(kruskal(3,mst).orElseThrow()==3);
    require(prim(weighted(3,mst,false)).orElseThrow()==3);
    require(kruskal(3,new int[][]{{0,1,1}}).isEmpty());
    require(prim(weighted(3,new int[][]{{0,1,1}},false)).isEmpty());
    var directed=adjacencyList(4,new int[][]{{0,1},{1,2},{2,0},{2,3}},true);
    require(sameScc(kosaraju(directed),tarjanScc(directed),4));
    var critical=criticalConnections(4,new int[][]{{0,1},{1,2},{2,0},{1,3}});
    require(critical.bridges.size()==1&&critical.articulationPoints.equals(java.util.List.of(1)));
    require(criticalConnections(2,new int[][]{{0,1},{0,1}}).bridges.isEmpty());
    int[][] bell={{0,1,4},{0,2,5},{1,2,-3}};
    require(bellmanFord(3,bell,0).distance[2]==1);
    require(!bellmanFord(3,bell,0).reachableNegativeCycle);
    require(bellmanFord(3,new int[][]{{0,1,1},{1,2,-3},{2,1,1}},0).reachableNegativeCycle);
    require(floydWarshall(3,bell)[0][2]==1);
    require(zeroOneBfs(weighted(3,new int[][]{{0,1,1},{0,2,0},{2,1,0}},true),0)[1]==0);
    java.util.Random random=new java.util.Random(19);
    for(int iteration=0;iteration<120;iteration++) {
        int n=2+random.nextInt(6); var edges=new java.util.ArrayList<int[]>();
        for(int u=0;u<n;u++)for(int v=0;v<n;v++)if(u!=v&&random.nextInt(3)==0)
            edges.add(new int[]{u,v,random.nextInt(2)});
        int[][] e=edges.toArray(new int[0][]);
        var w=weighted(n,e,true); long[][] all=floydWarshall(n,e);
        for(int s=0;s<n;s++) {
            long[] d=dijkstra(w,s), z=zeroOneBfs(w,s);
            for(int v=0;v<n;v++) {
                long f=all[s][v];
                if(f==Long.MAX_VALUE/4)require(d[v]==Long.MAX_VALUE&&z[v]==Long.MAX_VALUE);
                else require(d[v]==f&&z[v]==f);
            }
        }
        var treeEdges=new java.util.ArrayList<int[]>();
        for(int v=1;v<n;v++)treeEdges.add(new int[]{random.nextInt(v),v,random.nextInt(15)-5});
        for(int k=0;k<n;k++) {int u=random.nextInt(n),v=random.nextInt(n);if(u!=v)treeEdges.add(new int[]{u,v,random.nextInt(15)-5});}
        int[][] te=treeEdges.toArray(new int[0][]);
        require(kruskal(n,te).orElseThrow()==prim(weighted(n,te,false)).orElseThrow());
        var unweighted=new java.util.ArrayList<java.util.List<Integer>>();
        for(int u=0;u<n;u++)unweighted.add(new java.util.ArrayList<>());
        for(int[] x:e)unweighted.get(x[0]).add(x[1]);
        require(sameScc(kosaraju(unweighted),tarjanScc(unweighted),n));
        var dagEdges=new java.util.ArrayList<int[]>();
        for(int u=0;u<n;u++)for(int v=u+1;v<n;v++)if(random.nextBoolean())
            dagEdges.add(new int[]{u,v,random.nextInt(11)-5});
        int[][] de=dagEdges.toArray(new int[0][]);long[][] dagDist=floydWarshall(n,de);
        for(int s=0;s<n;s++){
            BellmanFordResult result=bellmanFord(n,de,s);require(!result.reachableNegativeCycle);
            for(int v=0;v<n;v++)require(result.distance[v]==dagDist[s][v]);
        }
        var undirectedEdges=new java.util.ArrayList<int[]>();
        for(int k=0;k<n+2;k++){int u=random.nextInt(n),v=random.nextInt(n);if(u!=v)undirectedEdges.add(new int[]{u,v});}
        int[][] ue=undirectedEdges.toArray(new int[0][]);
        CriticalResult found=criticalConnections(n,ue);
        int original=componentsAfter(n,ue,-1,-1);
        var bridgeIds=new java.util.HashSet<Integer>();
        for(int id=0;id<ue.length;id++)if(componentsAfter(n,ue,id,-1)>original)bridgeIds.add(id);
        require(found.bridges.size()==bridgeIds.size());
        for(int[] bridge:found.bridges){
            boolean matched=false;
            for(int id:bridgeIds)if((ue[id][0]==bridge[0]&&ue[id][1]==bridge[1])||(ue[id][1]==bridge[0]&&ue[id][0]==bridge[1]))matched=true;
            require(matched);
        }
        for(int v=0;v<n;v++)require(found.articulationPoints.contains(v)==(componentsAfter(n,ue,-1,v)>original));
    }
    System.out.println("Graph examples and 120 randomized cross-checks passed");
}
'''

with tempfile.TemporaryDirectory() as directory:
    source = Path(directory) / 'GraphCheck.java'
    source.write_text('public class GraphCheck {\n' + java + main + '\n}')
    subprocess.run(['javac', str(source)], check=True)
    subprocess.run(['java', '-cp', directory, 'GraphCheck'], check=True)
