package Monitor;
$ENV{LC_ALL}='C';
use strict; use warnings; use JSON::PP; use Time::HiRes qw(time);
use Exporter 'import'; our @EXPORT_OK=qw(run_command parse_speed parse_nettop parse_processes group_apps parse_top parse_pressure);
sub run_command {
    my ($timeout,@args)=@_;
    my $pid=open(my $pipe,'-|');
    return {output=>'',exit=>127,error=>'Cannot start command'} unless defined $pid;
    if (!$pid) {open STDERR,'>','/dev/null'; exec @args; exit 127;}
    my $output='';my $err;
    eval {local $SIG{ALRM}=sub {die "Command timed out\n"};alarm $timeout;local $/;$output=<$pipe>//'';alarm 0;};
    $err=$@;alarm 0;kill 'KILL',$pid if $err;close $pipe;
    my $status=$?;my $exit=$err?124:($status&127)?128+($status&127):$status>>8;
    return {output=>$output,exit=>$exit,error=>$err?'Command timed out':$exit?"Command unavailable or failed (exit $exit)":undef};
}
sub numeric {defined($_[0]) && !ref($_[0]) && $_[0] =~ /\A\d+(?:\.\d+)?\z/}
sub parse_speed {
    my ($raw,$exit)=@_;my $d=eval {decode_json($raw)};
    return {ok=>JSON::PP::false,error=>$exit==124?'Speed test timed out':'Speed test failed or returned no usable result'}
        if $exit || ref($d) ne 'HASH' || defined($d->{error_code}) || defined($d->{error_domain})
        || !numeric($d->{dl_throughput}) || !numeric($d->{ul_throughput}) || $d->{dl_throughput}<=0 || $d->{ul_throughput}<=0;
    return {ok=>JSON::PP::true,downloadMbps=>$d->{dl_throughput}/1e6,uploadMbps=>$d->{ul_throughput}/1e6,
        responsiveness=>numeric($d->{responsiveness})?0+$d->{responsiveness}:undef,
        idleMs=>numeric($d->{base_rtt})?0+$d->{base_rtt}:undef,interface=>$d->{interface_name}//undef};
}
# Minimal CSV scanner supports quoted process names, commas, escaped quotes.
sub csv {
    my ($line)=@_;my @v;my $v='';my $q=0;
    for(my $i=0;$i<length($line);$i++) {my $c=substr($line,$i,1);
        if($c eq '"') {if($q && substr($line,$i+1,1) eq '"') {$v.='"';$i++} else {$q=!$q}}
        elsif($c eq ',' && !$q) {push @v,$v;$v=''} else {$v.=$c}
    } push @v,$v;return @v;
}
sub parse_nettop {
    my ($raw)=@_;my @blocks;my $current;my ($ix,$ox);
    for my $line (split /\n/,$raw) {
        my @v=csv($line);s/^\s+|\s+$//g for @v;
        if(grep {$_ eq 'bytes_in'} @v) {
            my %idx;@idx{@v}=(0..$#v);($ix,$ox)=@idx{qw(bytes_in bytes_out)};
            $current={};push @blocks,$current;next;
        }
        next unless $current && defined($ix) && defined($ox) && defined($v[$ix]) && defined($v[$ox]);
        next unless $v[0] =~ /\A(.+)\.(\d+)\z/ && numeric($v[$ix]) && numeric($v[$ox]);
        my ($name,$pid)=($1,$2);
        $current->{$pid}={pid=>0+$pid,name=>$name,rx=>0+$v[$ix],tx=>0+$v[$ox]};
    }
    return undef unless @blocks>=2;
    # With -d, the second block contains deltas over nettop's requested 1s interval.
    return [values %{$blocks[-1]}];
}
sub parse_processes {
    my ($raw)=@_;my %p;
    for (split /\n/,$raw) {
        next unless /^\s*(\d+)\s+(\d+)\s+([\d.]+)\s+(\d+)\s+(.+?)\s*$/;
        $p{$1}={pid=>0+$1,ppid=>0+$2,cpu=>0+$3,rssKiB=>0+$4,path=>$5};
    }return \%p;
}
sub app_name {
    my ($pid,$fallback,$procs)=@_;my %seen;
    # Prefer the outermost .app bundle of the process itself. Traverse parents
    # only when there is no bundle; never guess a browser for system daemons.
    for(1..8) {
        last if !$pid || $pid<=1 || $seen{$pid}++ || !$procs->{$pid};
        my $p=$procs->{$pid};return $1 if $p->{path} =~ m{(?:\A|/)([^/]+)\.app/};
        $pid=$p->{ppid};
    }
    return $fallback;
}
sub group_apps {
    my ($rows,$procs)=@_;return undef unless defined $rows;my %apps;
    for my $r (@$rows) {
        my $name=app_name($r->{pid},$r->{name},$procs);
        my $a=$apps{$name}//={name=>$name,rx=>0,tx=>0,processes=>0};
        $a->{rx}+=$r->{rx};$a->{tx}+=$r->{tx};$a->{processes}++;
    }
    return [sort {($b->{rx}+$b->{tx})<=>($a->{rx}+$a->{tx}) || $a->{name} cmp $b->{name}} grep {$_->{rx}+$_->{tx}>0} values %apps];
}
sub parse_top {
    my ($raw)=@_;my @cpu=($raw =~ /CPU usage:\s*([\d.]+)% user,\s*([\d.]+)% sys,\s*([\d.]+)% idle/g);
    my $busy=@cpu>=6 ? 100-$cpu[-1]:undef;
    my @mem=($raw =~ /PhysMem:\s*([^\n]+)/g);my ($used)=@mem ? $mem[-1] =~ /^([\d.]+[KMGT]?) used/ : ();
    return {cpuBusy=>$busy,ramUsed=>$used};
}
sub parse_pressure {
    my ($raw)=@_;$raw =~ s/^\s+|\s+$//g;
    return $raw eq '1'?'normal':$raw eq '2'?'warning':$raw eq '4'?'critical':undef;
}
1;
