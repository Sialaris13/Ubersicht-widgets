#!/usr/bin/perl
use strict;use warnings;use FindBin;use lib "$FindBin::Bin/lib";
use Monitor qw(run_command parse_nettop parse_processes group_apps parse_top parse_pressure);use JSON::PP;use Time::HiRes qw(time);
sub main {
    my $path=__FILE__; $path =~ s/[^\/]+$/config.json/;
    open my $cfg,'<',$path or die "Cannot read config.json: $!\n";
    my $config; {local $/; $config=decode_json(<$cfg>);} close $cfg;
    my $max=$config->{maxApps}//10;
    die "maxApps must be an integer from 1 to 30\n" unless !ref($max) && $max =~ /\A\d+\z/ && $max>=1 && $max<=30;

    # Start the two one-second samplers together, each with its own deadline.
    my @jobs;
    for my $spec (['network',qw(/usr/bin/nettop -d -P -L 2 -s 1 -x -n -t external -J), 'bytes_in,bytes_out'],['system',qw(/usr/bin/top -l 2 -s 1 -n 0)]) {
        my ($name,@args)=@$spec;my $pid=open(my $pipe,'-|');
        if(!defined $pid) {push @jobs,[$name,undef];next;}
        if(!$pid) {print encode_json(run_command(6,@args));exit 0;}
        push @jobs,[$name,$pipe,$pid];
    }
    my %raw;
    for my $j (@jobs) {
        my ($name,$pipe,$pid)=@$j;
        if($pipe) {my $out;eval {local $SIG{ALRM}=sub {die "deadline\n"};alarm 8;local $/;$out=<$pipe>;alarm 0;};alarm 0;kill 'KILL',$pid if $@;close $pipe;$raw{$name}=eval {decode_json($out//'')};}
    }
    my $ps=run_command(3,'/bin/ps','-axo','pid=,ppid=,pcpu=,rss=,comm=');
    my $procs=parse_processes($ps->{output});
    my $n=$raw{network};my $rows=$n && !$n->{exit}?parse_nettop($n->{output}):undef;
    my $apps=group_apps($rows,$procs);
    splice(@$apps,$max) if defined($apps) && @$apps>$max;
    my $t=$raw{system};my $system=$t && !$t->{exit}?parse_top($t->{output}):{cpuBusy=>undef,ramUsed=>undef};
    my $pressure=run_command(2,'/usr/sbin/sysctl','-n','kern.memorystatus_vm_pressure_level');
    $system->{memoryPressure}=$pressure->{exit}?undef:parse_pressure($pressure->{output});
    my $swap=run_command(2,'/usr/sbin/sysctl','vm.swapusage');
    ($system->{swapUsed})=$swap->{output}=~/used\s*=\s*([\d.]+[KMGT])/;
    my @heavy=sort {$b->{cpu}<=>$a->{cpu}} values %$procs;
    my $leader=@heavy && $heavy[0]{cpu}>0 ? $heavy[0]:undef;
    if($leader) {my $fallback=$leader->{path};$fallback=~s{.*/}{};my $group=group_apps([{pid=>$leader->{pid},name=>$fallback,rx=>1,tx=>0}],$procs);$system->{cpuLeader}={name=>$group->[0]{name},cpu=>$leader->{cpu}};}
    print encode_json({version=>'0.1.2',completedTime=>time,apps=>$apps,system=>$system,
        networkError=>defined($rows)?undef:'Per-app traffic unavailable (nettop access or output)',
        processError=>$ps->{exit}?'Process names unavailable; showing reported process labels':undef});
}
main() unless caller;1;
