package PowerStorage;
use strict;use warnings;use Exporter 'import';
our @EXPORT_OK=qw(run_command parse_battery parse_cycles parse_df validate_volumes);
$ENV{LC_ALL}='C';
sub run_command {
    my ($timeout,@args)=@_;my $pid=open(my $pipe,'-|');return {exit=>127,output=>''} unless defined $pid;
    if(!$pid) {open STDERR,'>','/dev/null';exec @args;exit 127;}
    my $out='';my $error;
    eval {local $SIG{ALRM}=sub {die "timeout\n"};alarm $timeout;local $/;$out=<$pipe>//'';alarm 0;};$error=$@;alarm 0;
    kill 'KILL',$pid if $error;close $pipe;my $status=$?;
    return {output=>$out,exit=>$error?124:($status&127)?128+($status&127):$status>>8};
}
sub parse_battery {
    my ($raw)=@_;my ($source)=$raw =~ /Now drawing from '([^']+)'/;
    my ($level,$state)=$raw =~ /-InternalBattery[^\n]*?\b(\d+)%;\s*([^;\n]+)/;
    my $valid=defined($level) && $level<=100;
    my $present=$raw =~ /-InternalBattery/ ? 1:defined($source)?0:undef;
    return {source=>$source,present=>$present,percent=>$valid?0+$level:undef,state=>$valid?$state:undef};
}
sub parse_cycles {
    my ($raw)=@_;my ($cycles)=$raw =~ /^\s*"CycleCount"\s*=\s*(\d+)\s*$/m;return defined($cycles)?0+$cycles:undef;
}
sub validate_volumes {
    my ($v)=@_;die "volumes must contain 1 to 4 entries\n" unless ref($v) eq 'ARRAY' && @$v && @$v<=4;
    for (@$v) {die "Each volume needs a label and absolute path\n" unless ref($_) eq 'HASH'
        && defined($_->{label}) && !ref($_->{label}) && length($_->{label}) && length($_->{label})<=80
        && defined($_->{path}) && !ref($_->{path}) && $_->{path} =~ m{\A/[^\x00-\x1f]*\z};}
    return $v;
}
sub parse_df {
    my ($raw)=@_;
    for my $line (split /\n/,$raw) {
        next unless $line =~ /^\S+\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)%\s+(.+)$/;
        my ($total,$used,$available,$pct)=($1,$2,$3,$4);next unless $total>0 && $pct<=100;
        # APFS can share capacity across volumes: preserve df's own reported
        # capacity percentage rather than inventing usage from total-minus-free.
        return {totalBytes=>$total*1024,usedBytes=>$used*1024,availableBytes=>$available*1024,usedPercent=>0+$pct};
    }return undef;
}
1;
